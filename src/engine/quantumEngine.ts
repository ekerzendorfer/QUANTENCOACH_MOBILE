import {
  BlockType,
  CationChallenge,
  DiagnosticResult,
  ElementData,
  OrbitalBox,
  QuantumNumbers,
  SubshellState,
  TargetElectronRef,
} from '../types/chemistry';

export const SHELL_NAMES = ['K', 'L', 'M', 'N'] as const;
export const SHELL_MAX_LEVEL1 = [2, 8, 8, 2] as const;

export const CORE_EXPANSIONS: Record<string, string> = {
  '[He]': '1s²',
  '[Ne]': '1s² 2s² 2p⁶',
  '[Ar]': '1s² 2s² 2p⁶ 3s² 3p⁶',
  '[Ar] 3d¹⁰': '1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰',
};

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
    .map((ch) => SUPERSCRIPTS[ch] ?? ch)
    .join('');
}

export function parseSubshellId(id: string): { n: number; l: number; block: BlockType; boxCount: number } {
  const n = Number(id[0]);
  const block = id[1] as BlockType;
  const l = block === 's' ? 0 : block === 'p' ? 1 : 2;
  const boxCount = l * 2 + 1;
  return { n, l, block, boxCount };
}

export function createEmptySubshells(subshellIds: string[]): SubshellState[] {
  return subshellIds.map((id) => {
    const { n, l, block, boxCount } = parseSubshellId(id);
    const boxes: OrbitalBox[] = [];
    for (let i = 0; i < boxCount; i++) {
      boxes.push({ ml: i - l, spins: [] });
    }
    return { id, n, l, block, boxes };
  });
}

/**
 * Determine which valence subshells should be shown for an element or cation in Level 2/3.
 */
export function getValenceSubshellOrder(element: ElementData, cation?: CationChallenge): string[] {
  if (cation) {
    return Object.keys(cation.valenceOrbitals); // e.g. ['4s', '3d']
  }
  const keys = Object.keys(element.valenceOrbitals);
  // For s-block elements in period 2, 3, 4: include the corresponding p or d only when helpful?
  // Actually showing the exact valence subshells of the period/block makesaufbau-errors testable too!
  // Let's check:
  // Period 1 (H, He): ['1s']
  // Period 2 (Li-Ne): s-block Li/Be -> ['2s', '2p'] so students know not to fill 2p; or keep compact?
  // Wait: For Li/Be, showing ['2s', '2p'] lets students see 2s fills before 2p. For K/Ca in Level 2+, ['4s', '3d'] lets us check Madelung!
  if (element.period === 1) return ['1s'];
  if (element.period === 2) return ['2s', '2p'];
  if (element.period === 3) return ['3s', '3p'];
  if (element.period === 4) {
    if (element.block === 's' || element.block === 'd') return ['4s', '3d'];
    return ['4s', '4p']; // Ga-Kr have coreLabel "[Ar] 3d¹⁰"
  }
  return keys;
}

/**
 * Build canonical Hund + Pauli compliant orbital box state from target counts.
 */
export function buildCanonicalSubshells(
  subshellOrder: string[],
  targetCounts: Record<string, number>
): SubshellState[] {
  const states = createEmptySubshells(subshellOrder);
  for (const sub of states) {
    const count = targetCounts[sub.id] ?? 0;
    const nBoxes = sub.boxes.length;
    // First pass: single 'up' electrons left to right (Hund's rule)
    for (let i = 0; i < Math.min(count, nBoxes); i++) {
      sub.boxes[i].spins.push('up');
    }
    // Second pass: pair with 'down' electrons left to right (Pauli)
    if (count > nBoxes) {
      for (let i = 0; i < count - nBoxes; i++) {
        sub.boxes[i].spins.push('down');
      }
    }
  }
  return states;
}

/**
 * Format current orbital box state into crisp chemical notation, e.g. "[Ar] 4s² 3d⁶".
 */
export function formatLiveConfig(coreLabel: string, subshells: SubshellState[]): string {
  const parts: string[] = [];
  if (coreLabel) parts.push(coreLabel);
  for (const sub of subshells) {
    const count = sub.boxes.reduce((sum, b) => sum + b.spins.length, 0);
    if (count > 0) {
      parts.push(`${sub.id}${toSuperscript(count)}`);
    }
  }
  if (parts.length === 0) return '—';
  if (parts.length === 1 && coreLabel) return `${coreLabel} (leer)`;
  return parts.join(' ');
}

export function formatTargetConfig(coreLabel: string, valenceOrbitals: Record<string, number>): string {
  const parts: string[] = [];
  if (coreLabel) parts.push(coreLabel);
  for (const [id, count] of Object.entries(valenceOrbitals)) {
    if (count > 0) parts.push(`${id}${toSuperscript(count)}`);
  }
  return parts.join(' ');
}

/**
 * LEVEL 1: Deterministic Bohr Shell Validator (SEK 1, Z=1..20).
 */
export function validateBohrShells(element: ElementData, userShells: number[]): DiagnosticResult {
  const target = element.shells;
  const userTotal = userShells.reduce((a, b) => a + b, 0);
  const targetTotal = element.z;

  // Trim trailing zeros for comparison
  const trimmed = [...userShells];
  while (trimmed.length > 1 && trimmed[trimmed.length - 1] === 0) {
    trimmed.pop();
  }

  // 1. Check total electron count first if wrong
  if (userTotal !== targetTotal) {
    const diff = userTotal - targetTotal;
    const hintWord = diff > 0 ? `${diff} Elektron${diff === 1 ? '' : 'en'} zu viel` : `${Math.abs(diff)} Elektron${Math.abs(diff) === 1 ? '' : 'en'} zu wenig`;
    return {
      ok: false,
      category: 'electron_count',
      title: 'Elektronenzahl passt nicht',
      message: `${element.name} (${element.symbol}) hat die Ordnungszahl Z = ${element.z} → genau ${targetTotal} Elektronen. Du hast aktuell ${userTotal} verteilt (${hintWord}).`,
    };
  }

  // 2. Check shell filling order (inner shell must be full before outer shell starts)
  for (let i = 0; i < trimmed.length - 1; i++) {
    const maxCap = SHELL_MAX_LEVEL1[i];
    if (trimmed[i] < maxCap && trimmed.slice(i + 1).some((v) => v > 0)) {
      return {
        ok: false,
        category: 'madelung',
        title: 'Schalen-Aufbauprinzip verletzt',
        message: `Die innere ${SHELL_NAMES[i]}-Schale muss zuerst voll besetzt sein (${maxCap} e⁻), bevor Elektronen in die ${SHELL_NAMES[i + 1]}-Schale wandern.`,
      };
    }
  }

  // 3. Check exact match per shell
  const exact =
    trimmed.length === target.length &&
    target.every((val, idx) => trimmed[idx] === val);

  if (!exact) {
    return {
      ok: false,
      category: 'madelung',
      title: 'Schalenverteilung prüfen',
      message: `${element.name} steht in der ${element.period}. Periode (${element.period} besetzte Schalen) und der ${romanMainGroup(element.mainGroup)}. Hauptgruppe (${element.valenceElectrons} Außenelektronen).`,
    };
  }

  return {
    ok: true,
    title: 'Perfekte Schalenbesetzung!',
    message: `${element.symbol} (${target.join(' · ')}): ${element.period}. Periode, ${element.valenceElectrons} Valenzelektron${element.valenceElectrons === 1 ? '' : 'en'} in der ${SHELL_NAMES[target.length - 1]}-Schale.`,
    valenceSummary: element.valenceInfo,
  };
}

/**
 * LEVEL 2 & 3: Deterministic Orbital-Box Validator
 * Checks: Pauli → Electron count → Transition-metal ionization → Cr/Cu Exception → Madelung → Hund.
 */
export function validateOrbitals(
  element: ElementData,
  userSubshells: SubshellState[],
  cation?: CationChallenge
): DiagnosticResult {
  const targetOrbitals = cation ? cation.valenceOrbitals : element.valenceOrbitals;
  const targetTotal = Object.values(targetOrbitals).reduce((a, b) => a + b, 0);
  const userCounts: Record<string, number> = {};
  let userTotal = 0;

  // 1. PAULI-CHECK (Highest priority: illegal spin pair in any single box)
  for (const sub of userSubshells) {
    let subTotal = 0;
    for (const box of sub.boxes) {
      subTotal += box.spins.length;
      if (box.spins.length === 2 && box.spins[0] === box.spins[1]) {
        const pairStr = box.spins[0] === 'up' ? '↑↑' : '↓↓';
        return {
          ok: false,
          category: 'pauli',
          title: 'Pauli-Prinzip verletzt',
          message: `Im ${sub.id}-Orbital stehen zwei Elektronen mit gleichem Spin (${pairStr}) im selben Kästchen. Zwei Elektronen in einem Orbital müssen antiparallele Spins (↑↓) haben.`,
        };
      }
    }
    userCounts[sub.id] = subTotal;
    userTotal += subTotal;
  }

  // 2. ELEKTRONENZAHL-CHECK
  if (userTotal !== targetTotal) {
    const label = cation ? `${cation.name} (${cation.symbol})` : `${element.name} (${element.symbol})`;
    const context = cation
      ? `Neutrales ${element.symbol} hat ${element.valenceElectrons} Valenzelektronen; für ${cation.symbol} werden ${cation.charge} Elektronen abgegeben → ${targetTotal} Valenzelektronen.`
      : element.mainGroup
        ? `${romanMainGroup(element.mainGroup)}. Hauptgruppe → genau ${targetTotal} Valenzelektronen außerhalb von ${element.coreLabel || 'dem Kern'}.`
        : `Ordnungszahl Z = ${element.z} (Gruppe ${element.iupacGroup}) → ${targetTotal} Valenzelektronen nach ${element.coreLabel}.`;

    return {
      ok: false,
      category: 'electron_count',
      title: 'Valenzelektronen-Zahl falsch',
      message: `${label} braucht genau ${targetTotal} Valenzelektronen (aktuell: ${userTotal}). ${context}`,
    };
  }

  // 3. ÜBERGANGSMETALL-IONISATION (Stufe 3 Cations)
  if (cation) {
    const user4s = userCounts['4s'] ?? 0;
    const target4s = targetOrbitals['4s'] ?? 0;
    if (user4s > target4s) {
      return {
        ok: false,
        category: 'ionization',
        title: 'Übergangsmetall-Ionisation beachten!',
        message: `Bei Kationen wie ${cation.symbol} werden IMMER zuerst die äußeren 4s-Elektronen abgegeben, erst danach 3d-Elektronen. Das 4s-Kästchen muss daher leer bleiben (4s⁰ 3d${toSuperscript(targetOrbitals['3d'] ?? 0)}).`,
      };
    }
  }

  // 4. AUSNAHME-CHECK (Cr & Cu neutral atoms)
  if (!cation && element.isException) {
    if (element.symbol === 'Cr' && userCounts['4s'] === 2 && userCounts['3d'] === 4) {
      return {
        ok: false,
        category: 'exception',
        title: 'Aufbau-Ausnahme bei Chrom (Cr)!',
        message: `Du hast 4s² 3d⁴ gesetzt. Bei Chrom wechselt ein 4s-Elektron ins 3d-Niveau, weil eine halbgefüllte 3d⁵-Unterschale energetisch besonders stabil ist → [Ar] 4s¹ 3d⁵.`,
      };
    }
    if (element.symbol === 'Cu' && userCounts['4s'] === 2 && userCounts['3d'] === 9) {
      return {
        ok: false,
        category: 'exception',
        title: 'Aufbau-Ausnahme bei Kupfer (Cu)!',
        message: `Du hast 4s² 3d⁹ gesetzt. Bei Kupfer wechselt ein 4s-Elektron ins 3d-Niveau, um eine vollbesetzte, besonders stabile 3d¹⁰-Unterschale zu erreichen → [Ar] 4s¹ 3d¹⁰.`,
      };
    }
  }

  // 5. AUFBAUPRINZIP / MADELUNG-CHECK
  for (const sub of userSubshells) {
    const actual = userCounts[sub.id] ?? 0;
    const expected = targetOrbitals[sub.id] ?? 0;
    if (actual !== expected) {
      if (!cation && (userCounts['3d'] ?? 0) > 0 && (userCounts['4s'] ?? 0) < (targetOrbitals['4s'] ?? 0)) {
        return {
          ok: false,
          category: 'madelung',
          title: 'Aufbauprinzip / Madelung-Regel',
          message: `Bei neutralen Atomen liegt 4s energetisch unter 3d. Besetze zuerst das 4s-Orbital vollständig, bevor Elektronen in 3d kommen!`,
        };
      }
      const sSub = userSubshells.find((s) => s.block === 's');
      const pSub = userSubshells.find((s) => s.block === 'p');
      if (sSub && pSub && (userCounts[pSub.id] ?? 0) > 0 && (userCounts[sSub.id] ?? 0) < 2) {
        return {
          ok: false,
          category: 'madelung',
          title: 'Aufbauprinzip verletzt',
          message: `Das energieärmere ${sSub.id}-Orbital muss zuerst vollständig mit 2 Elektronen besetzt werden, bevor das ${pSub.id}-Unterniveau gefüllt wird.`,
        };
      }
      return {
        ok: false,
        category: 'madelung',
        title: 'Falsche Verteilung auf die Unterniveaus',
        message: `Prüfe die Verteilung zwischen den Unterniveaus. Gesucht ist ${formatTargetConfig(cation ? cation.coreLabel : element.coreLabel, targetOrbitals)}.`,
      };
    }
  }

  // 6. HUND'SCHE REGEL (for degenerate p and d subshells)
  for (const sub of userSubshells) {
    if (sub.boxes.length <= 1) continue;
    const hasPaired = sub.boxes.some((b) => b.spins.length === 2);
    const hasEmpty = sub.boxes.some((b) => b.spins.length === 0);
    if (hasPaired && hasEmpty) {
      return {
        ok: false,
        category: 'hund',
        title: "Hund'sche Regel verletzt",
        message: `Im ${sub.id}-Unterniveau wurden Elektronen bereits gepaart, obwohl noch leere Kästchen gleicher Energie frei sind. Besetze zuerst alle Kästchen einfach!`,
      };
    }
    // Check parallel spins among singly occupied boxes
    const singleSpins = sub.boxes.filter((b) => b.spins.length === 1).map((b) => b.spins[0]);
    if (singleSpins.length >= 2 && new Set(singleSpins).size > 1) {
      return {
        ok: false,
        category: 'hund',
        title: "Hund'sche Regel (Spin-Parallelität)",
        message: `Einfach besetzte Kästchen im ${sub.id}-Unterniveau müssen nach der Hund'schen Regel parallelen Spin haben (alle ↑ oder alle ↓).`,
      };
    }
  }

  const label = cation ? cation.symbol : element.symbol;
  const configStr = formatTargetConfig(cation ? cation.coreLabel : element.coreLabel, targetOrbitals);
  return {
    ok: true,
    title: 'Exakt besetzt!',
    message: `${label}: ${configStr}`,
    valenceSummary: cation ? cation.hint : element.valenceInfo,
  };
}

/**
 * Validate chosen charge / valence answer against element's acceptedCharges.
 */
export function validateValenceChoice(element: ElementData, chosen: string): DiagnosticResult {
  const norm = (s: string) => s.replace(/−/g, '-').trim();
  const isOk = element.acceptedCharges.some((acc) => norm(acc) === norm(chosen));

  if (isOk) {
    return {
      ok: true,
      title: 'Wertigkeit stimmt!',
      message: element.valenceInfo,
    };
  }

  let explanation = element.valenceInfo;
  if (element.mainGroup !== null) {
    if (element.mainGroup === 8) {
      explanation = `${element.name} ist ein Edelgas mit voller Außenschale → Wertigkeit 0 (bildet keine Ionen).`;
    } else if (element.mainGroup <= 3 && element.symbol !== 'H') {
      explanation = `${element.name} hat ${element.valenceElectrons} Außenelektron${element.valenceElectrons === 1 ? '' : 'en'} (Metall) → gibt diese ab → Ladung ${element.typicalCharge}.`;
    } else if (element.mainGroup >= 5 && element.mainGroup <= 7) {
      const missing = 8 - element.valenceElectrons;
      explanation = `${element.name} hat ${element.valenceElectrons} Valenzelektronen (Nichtmetall) → es fehlen ${missing} zum Oktett → Ladung ${element.typicalCharge}.`;
    }
  }

  return {
    ok: false,
    category: 'valence',
    title: 'Wertigkeit / Oktettregel prüfen',
    message: `Du hast „${chosen}“ gewählt, typisch für ${element.symbol} ist „${element.typicalCharge}“. ${explanation}`,
  };
}

/**
 * LEVEL 3: Deterministic Quantum Number Validator (general legality + match to target electron).
 */
export function validateQuantumNumbers(
  selected: QuantumNumbers,
  target: TargetElectronRef
): DiagnosticResult {
  const { n, l, ml, ms } = selected;

  // 1. Fundamental mathematical quantum rules
  if (l >= n) {
    return {
      ok: false,
      category: 'quantum_numbers',
      title: 'Unmögliche Nebenquantenzahl l',
      message: `Es muss immer l < n gelten (0 bis n−1). Bei Hauptquantenzahl n = ${n} ist l = ${l} nicht erlaubt!`,
    };
  }
  if (Math.abs(ml) > l) {
    return {
      ok: false,
      category: 'quantum_numbers',
      title: 'Magnetquantenzahl mₗ außerhalb des Bereichs',
      message: `Für l = ${l} (${l === 0 ? 's' : l === 1 ? 'p' : 'd'}-Orbital) gilt −l ≤ mₗ ≤ +l. Der Wert mₗ = ${ml > 0 ? `+${ml}` : ml} existiert hier nicht!`,
    };
  }

  // 2. Match against highlighted electron
  const exp = target.quantum;
  if (n !== exp.n) {
    return {
      ok: false,
      category: 'quantum_numbers',
      title: 'Hauptquantenzahl n prüfen',
      message: `Das markierte Elektron sitzt im ${target.subshellId}-Orbital → die Schalenzahl ist n = ${exp.n} (nicht ${n}).`,
    };
  }
  if (l !== exp.l) {
    const blockName = exp.l === 0 ? 's (l = 0)' : exp.l === 1 ? 'p (l = 1)' : 'd (l = 2)';
    return {
      ok: false,
      category: 'quantum_numbers',
      title: 'Nebenquantenzahl l prüfen',
      message: `Das markierte Elektron befindet sich im ${target.subshellId}-Orbital → für ${blockName} gilt l = ${exp.l}.`,
    };
  }
  if (ml !== exp.ml) {
    const expMlStr = exp.ml > 0 ? `+${exp.ml}` : String(exp.ml);
    return {
      ok: false,
      category: 'quantum_numbers',
      title: 'Magnetquantenzahl mₗ prüfen',
      message: `Lies die Kästchen-Beschriftung direkt unter dem blinkenden Elektron ab: dieses Kästchen hat mₗ = ${expMlStr}.`,
    };
  }
  if (ms !== exp.ms) {
    return {
      ok: false,
      category: 'quantum_numbers',
      title: 'Spinquantenzahl mₛ prüfen',
      message: `Achte auf die Pfeilrichtung des blinkenden Elektrons: ↑ entspricht +½, ↓ entspricht −½ (gesucht: mₛ = ${exp.ms}).`,
    };
  }

  return {
    ok: true,
    title: 'Quanten-Code geknackt!',
    message: `Eindeutige Adresse im ${target.subshellId}-Orbital: (n=${exp.n}, l=${exp.l}, mₗ=${exp.ml > 0 ? `+${exp.ml}` : exp.ml}, mₛ=${exp.ms}).`,
  };
}

export function romanMainGroup(mg: number | null): string {
  const map: Record<number, string> = {
    1: 'I',
    2: 'II',
    3: 'III',
    4: 'IV',
    5: 'V',
    6: 'VI',
    7: 'VII',
    8: 'VIII',
  };
  return mg ? map[mg] ?? String(mg) : 'NG';
}
