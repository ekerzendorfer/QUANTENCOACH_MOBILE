import type {
  BlockType,
  CationChallenge,
  ElementEntry,
  ElementsDatabase,
  QuantumErrorCategory,
  QuantumNumbersSpec,
  SwipeErrorCardData,
  SwipeErrorReason,
} from '../types/quantum';

export interface SubshellInfo {
  key: string;
  n: number;
  type: BlockType;
  l: 0 | 1 | 2;
  numBoxes: number;
  capacity: number;
  mlValues: number[];
}

export function parseSubshell(key: string): SubshellInfo {
  const n = Number(key[0]) || 1;
  const type = (key[1] as BlockType) || 's';
  if (type === 's') {
    return { key, n, type: 's', l: 0, numBoxes: 1, capacity: 2, mlValues: [0] };
  }
  if (type === 'p') {
    return { key, n, type: 'p', l: 1, numBoxes: 3, capacity: 6, mlValues: [-1, 0, 1] };
  }
  return {
    key,
    n,
    type: 'd',
    l: 2,
    numBoxes: 5,
    capacity: 10,
    mlValues: [-2, -1, 0, 1, 2],
  };
}

export function getQuizElements(db: ElementsDatabase): ElementEntry[] {
  return db.elements.filter((el) => el.quizEnabled !== false);
}

export function getElementByZ(db: ElementsDatabase, z: number): ElementEntry | undefined {
  return db.elements.find((e) => e.z === z);
}

export function getElementBySymbol(
  db: ElementsDatabase,
  symbol: string
): ElementEntry | undefined {
  return db.elements.find((e) => e.symbol === symbol);
}

export function createEmptyOrbitalBoxes(
  valenceOrbitals: Record<string, number>
): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  for (const sub of Object.keys(valenceOrbitals)) {
    const info = parseSubshell(sub);
    out[sub] = Array(info.numBoxes).fill(0);
  }
  return out;
}

export function fillSubshellByHund(sub: string, count: number): number[] {
  const info = parseSubshell(sub);
  const boxes = Array(info.numBoxes).fill(0);
  const clamped = Math.max(0, Math.min(info.capacity, count));
  for (let i = 0; i < Math.min(clamped, info.numBoxes); i++) {
    boxes[i] = 1;
  }
  for (let i = 0; i < Math.max(0, clamped - info.numBoxes); i++) {
    boxes[i] = 2;
  }
  return boxes;
}

export function buildIdealOrbitalBoxes(
  valenceOrbitals: Record<string, number>
): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  for (const [sub, count] of Object.entries(valenceOrbitals)) {
    out[sub] = fillSubshellByHund(sub, count);
  }
  return out;
}

const SUPERSCRIPTS: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
};

export function toSuperscript(n: number): string {
  return String(n)
    .split('')
    .map((c) => SUPERSCRIPTS[c] ?? c)
    .join('');
}

export function formatConfigNotation(
  coreLabel: string,
  valenceOrbitals: Record<string, number>,
  includeZeros = false
): string {
  const parts: string[] = [];
  if (coreLabel) parts.push(coreLabel);
  for (const [sub, count] of Object.entries(valenceOrbitals)) {
    if (count > 0 || includeZeros) {
      parts.push(`${sub}${toSuperscript(count)}`);
    }
  }
  return parts.join(' ');
}

export interface ValidationResult {
  ok: boolean;
  title: string;
  detail: string;
  errorCategory?: QuantumErrorCategory;
}

/**
 * Validate Stufe 1 Bohr Shell Model (K, L, M, N shells).
 */
export function validateBohrShells(
  el: ElementEntry,
  userShells: number[]
): ValidationResult {
  const expected = el.shells;
  const sameLen = userShells.length === expected.length;
  const exact = sameLen && expected.every((v, i) => userShells[i] === v);

  if (exact) {
    return {
      ok: true,
      title: `Korrekt: ${el.symbol} (${expected.join(' · ')})`,
      detail: el.valenceInfo,
    };
  }

  const userSum = userShells.reduce((a, b) => a + b, 0);
  if (userSum !== el.z) {
    return {
      ok: false,
      title: `${userSum} statt ${el.z} Elektronen verteilt`,
      detail: `${el.name} hat Ordnungszahl Z = ${el.z} → insgesamt ${el.z} Elektronen (${expected.join(' · ')}).`,
      errorCategory: 'madelung',
    };
  }

  const shellNames = ['K', 'L', 'M', 'N', 'O'];
  for (let i = 0; i < expected.length; i++) {
    if ((userShells[i] ?? 0) !== expected[i]) {
      return {
        ok: false,
        title: `Schalenbesetzung (${shellNames[i]}-Schale) nicht korrekt`,
        detail: `Korrekt für ${el.name} (Periode ${el.period}, ${el.mainGroup}. HG): ${expected.join(' · ')}. ${el.hint}`,
        errorCategory: 'madelung',
      };
    }
  }

  return {
    ok: false,
    title: `Korrekte Schalen: ${expected.join(' · ')}`,
    detail: el.hint,
    errorCategory: 'madelung',
  };
}

/**
 * Validate Stufe 2 & 3 Valence Orbital Boxes (Pauli, Hund, Madelung, Exceptions Cr/Cu/Mo/Pd/Ag, Cations 4th & 5th period).
 */
export function validateOrbitalBoxes(
  el: ElementEntry,
  userBoxes: Record<string, number[]>,
  cation?: CationChallenge
): ValidationResult {
  const targetOrbitals = cation ? cation.valenceOrbitals : el.valenceOrbitals;
  const targetCore = cation ? cation.coreLabel : el.coreLabel;
  const label = cation ? cation.symbol : el.symbol;

  // 1. Pauli check (defensive)
  for (const [sub, boxes] of Object.entries(userBoxes)) {
    if (boxes.some((c) => c > 2 || c < 0)) {
      return {
        ok: false,
        title: 'Pauli-Prinzip verletzt!',
        detail: `Im ${sub}-Niveau dürfen maximal 2 Elektronen mit entgegengesetztem Spin (↑↓) in einem Kästchen stehen.`,
        errorCategory: 'pauli',
      };
    }
  }

  // 2. Hund check across all multi-box subshells
  for (const [sub, boxes] of Object.entries(userBoxes)) {
    if (boxes.length > 1) {
      const hasDouble = boxes.some((c) => c === 2);
      const hasEmpty = boxes.some((c) => c === 0);
      if (hasDouble && hasEmpty) {
        return {
          ok: false,
          title: `Hund'sche Regel im ${sub}-Niveau verletzt!`,
          detail: `Besetze zuerst alle energiegleichen ${sub}-Kästchen einfach mit parallelem Spin (↑), bevor Elektronen gepaart (↑↓) werden.`,
          errorCategory: 'hund',
        };
      }
    }
  }

  const userCounts: Record<string, number> = {};
  let userTotal = 0;
  let targetTotal = 0;
  for (const sub of Object.keys(targetOrbitals)) {
    const sum = (userBoxes[sub] ?? []).reduce((a, b) => a + b, 0);
    userCounts[sub] = sum;
    userTotal += sum;
    targetTotal += targetOrbitals[sub];
  }

  // 3. Exact match (handles Pd 5s0 4d10 & all cations cleanly!)
  const allMatch = Object.keys(targetOrbitals).every(
    (sub) => userCounts[sub] === targetOrbitals[sub]
  );
  if (allMatch) {
    const notation = formatConfigNotation(targetCore, targetOrbitals, el.symbol === 'Pd' && !cation);
    return {
      ok: true,
      title: `Korrekt: ${label} = ${notation}`,
      detail: cation ? cation.hint : el.valenceInfo,
    };
  }

  // 4. Special exception: Palladium (Z=46, 5s0 4d10)
  if (!cation && el.symbol === 'Pd') {
    if (
      (userCounts['5s'] === 2 && userCounts['4d'] === 8) ||
      (userCounts['5s'] === 1 && userCounts['4d'] === 9)
    ) {
      return {
        ok: false,
        title: 'Ausnahme bei Palladium (Pd: 5s⁰ 4d¹⁰)!',
        detail:
          'Palladium ist eine besondere Ausnahme: Beide 5s-Elektronen rücken in das 4d-Niveau, sodass 5s leer bleibt und 4d¹⁰ voll besetzt ist!',
        errorCategory: 'exception',
      };
    }
  }

  // 5. Special exceptions: Cr (4s1 3d5), Mo (5s1 4d5), Cu (4s1 3d10), Ag (5s1 4d10)
  if (!cation && (el.symbol === 'Cr' || el.symbol === 'Mo')) {
    const sKey = el.period === 5 ? '5s' : '4s';
    const dKey = el.period === 5 ? '4d' : '3d';
    if (userCounts[sKey] === 2 && userCounts[dKey] === 4) {
      return {
        ok: false,
        title: `Aufbau-Ausnahme bei ${el.name} (${sKey}¹ ${dKey}⁵)!`,
        detail: `Ein ${sKey}-Elektron wechselt in das ${dKey}-Niveau, da eine halbgefüllte ${dKey}⁵-Unterschale (↑ ↑ ↑ ↑ ↑) energetisch besonders stabil ist.`,
        errorCategory: 'exception',
      };
    }
  }

  if (!cation && (el.symbol === 'Cu' || el.symbol === 'Ag')) {
    const sKey = el.period === 5 ? '5s' : '4s';
    const dKey = el.period === 5 ? '4d' : '3d';
    if (userCounts[sKey] === 2 && userCounts[dKey] === 9) {
      return {
        ok: false,
        title: `Aufbau-Ausnahme bei ${el.name} (${sKey}¹ ${dKey}¹⁰)!`,
        detail: `Ein ${sKey}-Elektron wechselt in das ${dKey}-Niveau, da eine vollbesetzte ${dKey}¹⁰-Unterschale energetisch besonders stabil ist.`,
        errorCategory: 'exception',
      };
    }
  }

  // 6. Cation ionization rule (Period 4: 4s before 3d; Period 5: 5s before 4d)
  if (cation) {
    const sKey = cation.period === 5 ? '5s' : '4s';
    const dKey = cation.period === 5 ? '4d' : '3d';
    if ((userCounts[sKey] ?? 0) > 0 && targetOrbitals[sKey] === 0) {
      return {
        ok: false,
        title: `Ionisations-Regel: Zuerst ${sKey} entleeren!`,
        detail: `Bei Übergangsmetall-Kationen (${cation.symbol}) werden immer zuerst die äußeren ${sKey}-Elektronen abgegeben, erst danach ${dKey}-Elektronen!`,
        errorCategory: 'cation',
      };
    }
  }

  // 7. Madelung check: s subshell left underfilled while p/d filled on normal neutral atom
  if (!cation && !el.isException) {
    const keys = Object.keys(targetOrbitals);
    const sKey = keys.find((k) => k.endsWith('s'));
    const otherKey = keys.find((k) => !k.endsWith('s'));
    if (
      sKey &&
      otherKey &&
      targetOrbitals[sKey] === 2 &&
      userCounts[sKey] < 2 &&
      userCounts[otherKey] > 0
    ) {
      return {
        ok: false,
        title: `Aufbauprinzip (Madelung): Erst ${sKey} füllen!`,
        detail: `Das energieärmere ${sKey}-Orbital wird vor ${otherKey} voll besetzt (${formatConfigNotation(targetCore, targetOrbitals)}).`,
        errorCategory: 'madelung',
      };
    }
  }

  // 8. Generic electron count / distribution mismatch
  const expectedNotation = formatConfigNotation(
    targetCore,
    targetOrbitals,
    el.symbol === 'Pd' && !cation
  );
  if (userTotal !== targetTotal) {
    return {
      ok: false,
      title: `${userTotal} statt ${targetTotal} Valenzelektronen platziert`,
      detail: `Gesucht war ${label}: ${expectedNotation}. ${cation ? cation.hint : el.hint}`,
      errorCategory: cation ? 'cation' : 'madelung',
    };
  }

  return {
    ok: false,
    title: `Korrekte Konfiguration: ${expectedNotation}`,
    detail: cation ? cation.hint : el.hint,
    errorCategory: cation ? 'cation' : el.isException ? 'exception' : 'madelung',
  };
}

/**
 * Compute deterministic last differentiating electron quantum numbers (n = 1..5) for Codeknacker.
 */
export function getQuantumNumberTarget(el: ElementEntry): QuantumNumbersSpec {
  const entries = Object.entries(el.valenceOrbitals).filter(([, c]) => c > 0);
  const [subshell, count] = entries[entries.length - 1] ?? ['1s', 1];
  const info = parseSubshell(subshell);
  const boxes = fillSubshellByHund(subshell, count);

  const isSecondHalf = count > info.numBoxes;
  const boxIndex = isSecondHalf ? count - info.numBoxes - 1 : count - 1;
  const ml = info.mlValues[Math.max(0, Math.min(info.mlValues.length - 1, boxIndex))];
  const ms: '+1/2' | '-1/2' = isSecondHalf ? '-1/2' : '+1/2';

  return {
    subshell,
    n: info.n,
    l: info.l,
    ml,
    ms,
    boxIndex,
    boxes,
  };
}

export function validateQuantumNumbers(
  target: QuantumNumbersSpec,
  answer: { n: number; l: number; ml: number; ms: '+1/2' | '-1/2' }
): ValidationResult {
  const wrongParts: string[] = [];
  if (answer.n !== target.n) wrongParts.push(`n = ${target.n} (Schale / ${target.subshell})`);
  if (answer.l !== target.l) {
    const lName = target.l === 0 ? 's' : target.l === 1 ? 'p' : 'd';
    wrongParts.push(`l = ${target.l} (${lName}-Orbital)`);
  }
  if (answer.ml !== target.ml) {
    const mlStr = target.ml > 0 ? `+${target.ml}` : String(target.ml);
    wrongParts.push(`mₗ = ${mlStr} (markiertes Kästchen)`);
  }
  if (answer.ms !== target.ms) {
    wrongParts.push(`mₛ = ${target.ms === '+1/2' ? '+½ (↑)' : '−½ (↓)'}`);
  }

  if (wrongParts.length === 0) {
    const mlStr = target.ml > 0 ? `+${target.ml}` : String(target.ml);
    return {
      ok: true,
      title: `Quanten-Code geknackt! (${target.subshell})`,
      detail: `n = ${target.n}, l = ${target.l}, mₗ = ${mlStr}, mₛ = ${target.ms === '+1/2' ? '+½' : '−½'}.`,
    };
  }

  return {
    ok: false,
    title: 'Quantenzahlen prüfen',
    detail: `Korrekt wäre: ${wrongParts.join(' · ')}.`,
    errorCategory: 'quantum_numbers',
  };
}

/**
 * Deterministic Swipe Error Card generator for any quizEnabled element or cation.
 */
export function buildSwipeErrorCard(
  el: ElementEntry,
  level: 1 | 2 | 3,
  variantRoll: number,
  cation?: CationChallenge
): SwipeErrorCardData {
  // ~42% true statements, ~58% carefully crafted diagnostic mistakes
  const makeCorrect = variantRoll < 0.42;

  if (cation) {
    const sKey = cation.period === 5 ? '5s' : '4s';
    const dKey = cation.period === 5 ? '4d' : '3d';
    const realNotation = formatConfigNotation(cation.coreLabel, cation.valenceOrbitals);
    if (makeCorrect) {
      return {
        claimTitle: `${cation.symbol} (${cation.name})`,
        claimNotation: realNotation,
        claimBoxes: buildIdealOrbitalBoxes(cation.valenceOrbitals),
        isCorrect: true,
        reasonCategory: null,
        explanation: `Richtig! ${cation.hint}`,
      };
    }
    // Wrong: removed from d instead of s!
    const origD = el.valenceOrbitals[dKey] ?? 0;
    const origS = el.valenceOrbitals[sKey] ?? 0;
    const fakeD = Math.max(0, origD - cation.charge);
    const fakeOrbitals: Record<string, number> = { [sKey]: origS, [dKey]: fakeD };
    return {
      claimTitle: `${cation.symbol} (${cation.name})`,
      claimNotation: formatConfigNotation(cation.coreLabel, fakeOrbitals),
      claimBoxes: buildIdealOrbitalBoxes(fakeOrbitals),
      isCorrect: false,
      reasonCategory: 'exception',
      explanation: `Falsch! Bei ${cation.symbol} werden zuerst die äußeren ${sKey}-Elektronen abgegeben → korrekt: ${realNotation}.`,
    };
  }

  // Stufe 1: Shell & Valence error cards
  if (level === 1) {
    if (makeCorrect) {
      return {
        claimTitle: `${el.name} (${el.symbol}, Z = ${el.z})`,
        claimNotation: `Schalen: ${el.shells.join(' · ')} · Ladung/Wertigkeit: ${el.typicalCharge}`,
        isCorrect: true,
        reasonCategory: null,
        explanation: `Stimmt! ${el.valenceInfo}.`,
      };
    }
    if (variantRoll < 0.72 && el.shells.length >= 2) {
      // Wrong shell distribution (e.g. K=2, L=9 or swapped outer)
      const wrongShells = [...el.shells];
      wrongShells[wrongShells.length - 1] = Math.max(1, wrongShells[wrongShells.length - 1] + 1);
      wrongShells[wrongShells.length - 2] = Math.max(1, wrongShells[wrongShells.length - 2] - 1);
      return {
        claimTitle: `${el.name} (${el.symbol}, Z = ${el.z})`,
        claimNotation: `Schalenbesetzung: ${wrongShells.join(' · ')}`,
        isCorrect: false,
        reasonCategory: 'madelung',
        explanation: `Falsch! Innere Schalen müssen regelkonform gefüllt sein → korrekt für ${el.symbol}: ${el.shells.join(' · ')}.`,
      };
    }
    // Wrong valence / typical charge
    const fakeCharge =
      el.typicalCharge === '+1'
        ? '−1'
        : el.typicalCharge === '+2'
          ? '−2'
          : el.typicalCharge === '−1'
            ? '+1'
            : el.typicalCharge === '−2'
              ? '+2'
              : el.typicalCharge === '0'
                ? '+2'
                : '+3';
    return {
      claimTitle: `${el.name} (${el.symbol}, ${el.mainGroup}. HG)`,
      claimNotation: `Typische Ionenladung / Wertigkeit: ${fakeCharge}`,
      isCorrect: false,
      reasonCategory: 'valence',
      explanation: `Falsch! ${el.valenceInfo} (typisch: ${el.typicalCharge}).`,
    };
  }

  // Stufe 2 & 3: Orbital boxes, Exceptions, Hund, Madelung
  const realNotation = formatConfigNotation(el.coreLabel, el.valenceOrbitals, el.symbol === 'Pd');
  if (makeCorrect) {
    return {
      claimTitle: `${el.name} (${el.symbol}, Z = ${el.z})`,
      claimNotation: realNotation,
      claimBoxes: buildIdealOrbitalBoxes(el.valenceOrbitals),
      isCorrect: true,
      reasonCategory: null,
      explanation: `Richtig! ${el.hint}`,
    };
  }

  // Special Exception Trap for Cr, Cu, Mo, Pd, Ag
  if (el.isException) {
    const sKey = el.period === 5 ? '5s' : '4s';
    const dKey = el.period === 5 ? '4d' : '3d';
    const naiveD =
      el.symbol === 'Pd' ? 8 : el.symbol === 'Cr' || el.symbol === 'Mo' ? 4 : 9;
    const fakeOrbitals: Record<string, number> = { [sKey]: 2, [dKey]: naiveD };
    return {
      claimTitle: `${el.name} (${el.symbol}, Z = ${el.z})`,
      claimNotation: formatConfigNotation(el.coreLabel, fakeOrbitals),
      claimBoxes: buildIdealOrbitalBoxes(fakeOrbitals),
      isCorrect: false,
      reasonCategory: 'exception',
      explanation:
        el.symbol === 'Pd'
          ? 'Falsch! Palladium ist eine besondere Ausnahme: Beide 5s-Elektronen rücken in das 4d-Niveau → [Kr] 5s⁰ 4d¹⁰!'
          : `Falsch! ${el.name} ist eine Aufbau-Ausnahme (stabile halb-/vollbesetzte d-Schale) → korrekt: ${realNotation}.`,
    };
  }

  // Hund's rule violation if element has 2..4 electrons in p or 2..8 in d
  const multiEntry = Object.entries(el.valenceOrbitals).find(([sub, cnt]) => {
    const info = parseSubshell(sub);
    return info.numBoxes > 1 && cnt >= 2 && cnt < info.capacity - 1;
  });

  if (multiEntry && variantRoll < 0.76) {
    const [sub, cnt] = multiEntry;
    const info = parseSubshell(sub);
    const badBoxes = buildIdealOrbitalBoxes(el.valenceOrbitals);
    // Pack electrons in pairs early -> violates Hund!
    const hundBroken = Array(info.numBoxes).fill(0);
    let rem = cnt;
    for (let i = 0; i < info.numBoxes && rem > 0; i++) {
      const put = Math.min(2, rem);
      hundBroken[i] = put;
      rem -= put;
    }
    badBoxes[sub] = hundBroken;
    return {
      claimTitle: `${el.name} (${el.symbol}, Z = ${el.z})`,
      claimNotation: `${realNotation} (Kästchenbesetzung prüfen!)`,
      claimBoxes: badBoxes,
      isCorrect: false,
      reasonCategory: 'hund',
      explanation: `Hund'sche Regel verletzt! Im ${sub}-Niveau müssen erst alle Kästchen einfach (↑) besetzt werden, bevor gepaart wird.`,
    };
  }

  // Madelung / Electron count mistake
  const fakeOrbitals = { ...el.valenceOrbitals };
  const keys = Object.keys(fakeOrbitals);
  const lastKey = keys[keys.length - 1];
  const lastInfo = parseSubshell(lastKey);
  fakeOrbitals[lastKey] =
    fakeOrbitals[lastKey] < lastInfo.capacity
      ? fakeOrbitals[lastKey] + 1
      : Math.max(1, fakeOrbitals[lastKey] - 1);

  return {
    claimTitle: `${el.name} (${el.symbol}, Z = ${el.z})`,
    claimNotation: formatConfigNotation(el.coreLabel, fakeOrbitals),
    claimBoxes: buildIdealOrbitalBoxes(fakeOrbitals),
    isCorrect: false,
    reasonCategory: 'madelung',
    explanation: `Falsche Elektronenzahl im ${lastKey}-Niveau! Korrekt für ${el.name} (Z = ${el.z}): ${realNotation}.`,
  };
}

export const SWIPE_REASON_LABELS: Record<SwipeErrorReason, string> = {
  hund: "Hund'sche Regel",
  pauli: 'Pauli-Prinzip',
  madelung: 'Aufbau / Madelung',
  valence: 'Valenz / Oktett',
  exception: 'Ausnahme / Ionisation',
};

export function mapSwipeReasonToErrorCategory(
  reason: SwipeErrorReason | null
): QuantumErrorCategory {
  switch (reason) {
    case 'hund':
      return 'hund';
    case 'pauli':
      return 'pauli';
    case 'exception':
      return 'exception';
    case 'valence':
      return 'valence';
    case 'madelung':
    default:
      return 'madelung';
  }
}
