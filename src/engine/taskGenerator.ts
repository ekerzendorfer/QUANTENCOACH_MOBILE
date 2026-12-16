import {
  CationChallenge,
  ConcreteTaskKind,
  DifficultyLevel,
  ElementData,
  ElementStat,
  ElementsDatabase,
  FocusFilter,
  GeneratedTask,
  PracticeMode,
  RuleCategory,
  SubshellState,
  SwipeStatement,
  TargetElectronRef,
} from '../types/chemistry';
import { SeededRNG } from './prng';
import {
  buildCanonicalSubshells,
  createEmptySubshells,
  getValenceSubshellOrder,
  romanMainGroup,
} from './quantumEngine';

export interface TaskPoolOptions {
  level: DifficultyLevel;
  practiceMode: PracticeMode;
  focus?: FocusFilter;
  onlySymbols?: string[];
  elementStats?: Record<string, ElementStat>;
}

/**
 * Strictly filter elements & cations according to the 3 curriculum levels + optional focus.
 */
export function getEligiblePool(
  db: ElementsDatabase,
  level: DifficultyLevel,
  focus: FocusFilter = 'all',
  onlySymbols?: string[]
): { elements: ElementData[]; cations: CationChallenge[] } {
  let elements = db.elements.filter((el) => {
    if (level === 1) return el.level === 1;
    if (level === 2) return el.level <= 2 && !el.isException;
    return el.level <= 3;
  });

  let cations = level === 3 ? [...db.cationChallenges] : [];

  if (focus === 'main_groups') {
    elements = elements.filter((e) => e.mainGroup !== null);
    cations = [];
  } else if (focus === 'd_block' && level >= 2) {
    elements = elements.filter((e) => e.block === 'd');
    if (level < 3) cations = [];
  } else if (focus === 'cations' && level === 3) {
    // Keep neutral d-block elements as fallback for modes that require neutral elements (e.g. PSE bridge)
    elements = elements.filter((e) => e.block === 'd');
  }

  if (onlySymbols && onlySymbols.length > 0) {
    const set = new Set(onlySymbols);
    const filteredEl = elements.filter((e) => set.has(e.symbol));
    const filteredCat = cations.filter((c) => set.has(c.symbol) || set.has(c.id));
    if (filteredEl.length > 0 || filteredCat.length > 0) {
      elements = filteredEl.length > 0 ? filteredEl : elements;
      cations = filteredCat;
    }
  }

  return { elements, cations };
}

/**
 * Weighted Spaced Repetition picker when not in deterministic duel mode.
 */
function pickElementWeighted(
  pool: ElementData[],
  rng: SeededRNG,
  stats?: Record<string, ElementStat>,
  recentSymbols: string[] = []
): ElementData {
  if (pool.length === 1) return pool[0];
  const recentSet = new Set(recentSymbols.slice(-3));

  const weights = pool.map((el) => {
    let w = 10;
    if (recentSet.has(el.symbol)) w *= 0.2;
    if (stats && stats[el.symbol]) {
      const s = stats[el.symbol];
      if (s.flagged) w += 18;
      if (s.errors > 0) {
        const errorRate = s.errors / Math.max(1, s.attempts);
        w += Math.round(errorRate * 22 + Math.min(12, s.errors * 3));
      }
      if (s.attempts > 4 && s.errors === 0) w *= 0.65;
    }
    return Math.max(1, w);
  });

  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng.next() * total;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

const STANDARD_CHARGE_POOL = ['+1', '+2', '+3', '4 Bind.', '−3', '−2', '−1', '0', '+1 / −1', '+2 / +3', '+1 / +2', '+4', '+5'];

function buildChargeChoices(el: ElementData, rng: SeededRNG): string[] {
  const correct = el.typicalCharge;
  const candidates = STANDARD_CHARGE_POOL.filter((c) => c !== correct && !el.acceptedCharges.includes(c));
  // Prefer realistic distractors for main-group vs d-block
  const preferred =
    el.block === 'd'
      ? ['+1', '+2', '+3', '+4', '+2 / +3', '+1 / +2', '0', '−2'].filter((c) => c !== correct)
      : ['+1', '+2', '+3', '4 Bind.', '−3', '−2', '−1', '0'].filter((c) => c !== correct);

  const distractorPool = preferred.length >= 3 ? preferred : candidates;
  const distractors = rng.shuffle(distractorPool).slice(0, 3);
  return rng.shuffle([correct, ...distractors]);
}

function buildElementChoices(target: ElementData, pool: ElementData[], rng: SeededRNG): ElementData[] {
  const sameBlockOrPeriod = pool.filter(
    (e) => e.symbol !== target.symbol && (e.period === target.period || e.mainGroup === target.mainGroup || e.block === target.block)
  );
  const fallback = pool.filter((e) => e.symbol !== target.symbol);
  const source = sameBlockOrPeriod.length >= 3 ? sameBlockOrPeriod : fallback;
  const distractors = rng.shuffle(source).slice(0, 3);
  return rng.shuffle([target, ...distractors]);
}

function chooseTargetElectron(subshells: SubshellState[], rng: SeededRNG): TargetElectronRef {
  // Prefer the highest-energy occupied subshell (e.g. 3d or 2p/3p/4p)
  const occupied = subshells.filter((s) => s.boxes.some((b) => b.spins.length > 0));
  const sub = occupied[occupied.length - 1] ?? subshells[0];

  const candidates: { boxIndex: number; spinIndex: number }[] = [];
  sub.boxes.forEach((box, bi) => {
    box.spins.forEach((_, si) => {
      candidates.push({ boxIndex: bi, spinIndex: si });
    });
  });

  const chosen = rng.pick(candidates);
  const box = sub.boxes[chosen.boxIndex];
  const spin = box.spins[chosen.spinIndex];

  return {
    subshellId: sub.id,
    boxIndex: chosen.boxIndex,
    spinIndex: chosen.spinIndex,
    quantum: {
      n: sub.n,
      l: sub.l,
      ml: box.ml,
      ms: spin === 'up' ? '+½' : '−½',
    },
  };
}

/**
 * Create a realistic Swipe Fehlersuche task (50% correct, 50% targeted misconception).
 */
function buildSwipeStatement(
  el: ElementData,
  level: DifficultyLevel,
  rng: SeededRNG
): SwipeStatement {
  const isCorrect = rng.next() < 0.5;

  // LEVEL 1: Shells or Valence Claim
  if (level === 1) {
    const useValenceClaim = rng.next() < 0.35;
    if (useValenceClaim) {
      if (isCorrect) {
        return {
          isCorrect: true,
          kind: 'valence_claim',
          displayShells: [...el.shells],
          displayChargeClaim: el.typicalCharge,
          explanation: `Stimmt! ${el.name} (${el.symbol}) hat ${el.valenceElectrons} Valenzelektron${el.valenceElectrons === 1 ? '' : 'en'} → ${el.valenceInfo}`,
          violationChoices: [],
        };
      }
      const wrongCharges = ['+1', '+2', '+3', '−1', '−2', '−3', '0'].filter(
        (c) => !el.acceptedCharges.includes(c) && c !== el.typicalCharge
      );
      const fakeCharge = rng.pick(wrongCharges);
      return {
        isCorrect: false,
        kind: 'valence_claim',
        violationCategory: 'valence',
        violationLabel: 'Falsche Wertigkeit / Ladung',
        displayShells: [...el.shells],
        displayChargeClaim: fakeCharge,
        explanation: `Falsch! ${el.name} (${romanMainGroup(el.mainGroup)}. HG) hat die typische Ladung/Wertigkeit ${el.typicalCharge}, nicht ${fakeCharge}.`,
        violationChoices: [
          { category: 'valence', label: 'Falsche Wertigkeit / Ladung' },
          { category: 'electron_count', label: 'Falsche Elektronenzahl' },
          { category: 'madelung', label: 'Innere Schale nicht voll' },
        ],
      };
    }

    // Shell distribution check
    if (isCorrect) {
      return {
        isCorrect: true,
        kind: 'shells',
        displayShells: [...el.shells],
        explanation: `Korrekt! ${el.name} (Z = ${el.z}) verteilt seine Elektronen auf die Schalen ${el.shells.join(' · ')}.`,
        violationChoices: [],
      };
    }

    // Create shell error (inner shell incomplete OR wrong electron count)
    const canInnerError = el.shells.length >= 2 && el.shells[el.shells.length - 2] >= 2;
    if (canInnerError && rng.next() < 0.5) {
      const broken = [...el.shells];
      broken[broken.length - 2] -= 1;
      broken[broken.length - 1] += 1;
      return {
        isCorrect: false,
        kind: 'shells',
        violationCategory: 'madelung',
        violationLabel: 'Innere Schale nicht voll',
        displayShells: broken,
        explanation: `Aufbauprinzip verletzt! Die innere Schale wurde nicht vollständig gefüllt (${broken.join(' · ')} statt ${el.shells.join(' · ')}).`,
        violationChoices: [
          { category: 'madelung', label: 'Innere Schale nicht voll' },
          { category: 'electron_count', label: 'Falsche Elektronenzahl' },
          { category: 'valence', label: 'Falsche Hauptgruppe' },
        ],
      };
    } else {
      const broken = [...el.shells];
      const delta = broken[broken.length - 1] >= 2 ? -1 : 1;
      broken[broken.length - 1] += delta;
      return {
        isCorrect: false,
        kind: 'shells',
        violationCategory: 'electron_count',
        violationLabel: 'Falsche Elektronenzahl',
        displayShells: broken,
        explanation: `Elektronenzahl stimmt nicht! ${el.name} hat Z = ${el.z} Elektronen (${el.shells.join(' · ')}), hier stehen ${broken.reduce((a, b) => a + b, 0)}.`,
        violationChoices: [
          { category: 'electron_count', label: 'Falsche Elektronenzahl' },
          { category: 'madelung', label: 'Innere Schale nicht voll' },
          { category: 'valence', label: 'Falsche Wertigkeit' },
        ],
      };
    }
  }

  // LEVEL 3: 35% chance for impossible/valid Quantum Number Set swipe card
  if (level === 3 && rng.next() < 0.35) {
    if (isCorrect) {
      const validSets = [
        { n: 2, l: 1, ml: -1, ms: '+½' },
        { n: 3, l: 2, ml: 2, ms: '−½' },
        { n: 4, l: 0, ml: 0, ms: '+½' },
        { n: 3, l: 1, ml: 0, ms: '−½' },
        { n: 3, l: 2, ml: -2, ms: '+½' },
      ];
      const q = rng.pick(validSets);
      return {
        isCorrect: true,
        kind: 'quantum_set',
        displayQuantum: q,
        explanation: `Erlaubter Quantenzahlen-Satz! Es gilt l < n (${q.l} < ${q.n}), |mₗ| ≤ l (${Math.abs(q.ml)} ≤ ${q.l}) und mₛ ∈ {+½, −½}.`,
        violationChoices: [],
      };
    }
    const invalidSets = [
      {
        q: { n: 2, l: 2, ml: 0, ms: '+½' },
        msg: 'Unmöglich! Bei n = 2 darf l höchstens n − 1 = 1 sein (kein 2d-Orbital!).',
      },
      {
        q: { n: 3, l: 1, ml: 2, ms: '−½' },
        msg: 'Unmöglich! Für l = 1 (p-Orbital) sind nur mₗ ∈ {−1, 0, +1} erlaubt, nicht +2.',
      },
      {
        q: { n: 1, l: 1, ml: 0, ms: '+½' },
        msg: 'Unmöglich! In der 1. Schale (n = 1) existiert nur das 1s-Orbital (l = 0).',
      },
      {
        q: { n: 4, l: 0, ml: -1, ms: '+½' },
        msg: 'Unmöglich! Für ein s-Orbital (l = 0) ist nur mₗ = 0 zulässig.',
      },
    ];
    const picked = rng.pick(invalidSets);
    return {
      isCorrect: false,
      kind: 'quantum_set',
      violationCategory: 'quantum_numbers',
      violationLabel: 'Unmögliche Quantenzahl',
      displayQuantum: picked.q,
      explanation: picked.msg,
      violationChoices: [
        { category: 'quantum_numbers', label: 'Unmögliche Quantenzahl' },
        { category: 'pauli', label: 'Pauli-Prinzip verletzt' },
        { category: 'hund', label: "Hund'sche Regel verletzt" },
      ],
    };
  }

  // LEVEL 2 & 3: Orbital Box Swipe Card
  const order = getValenceSubshellOrder(el);
  const canonical = buildCanonicalSubshells(order, el.valenceOrbitals);

  if (isCorrect) {
    return {
      isCorrect: true,
      kind: 'orbitals',
      displaySubshells: canonical,
      explanation: `Korrekt! ${el.name} (${el.symbol}) erfüllt Aufbauprinzip, Pauli-Prinzip und Hund'sche Regel.`,
      violationChoices: [],
    };
  }

  // Build deliberate error for this element
  const possibleErrors: (() => SwipeStatement)[] = [];

  // 1. Cr / Cu exception trap (Level 3)
  if (el.isException && (el.symbol === 'Cr' || el.symbol === 'Cu')) {
    possibleErrors.push(() => {
      const wrongCounts = el.symbol === 'Cr' ? { '4s': 2, '3d': 4 } : { '4s': 2, '3d': 9 };
      return {
        isCorrect: false,
        kind: 'orbitals',
        violationCategory: 'exception',
        violationLabel: 'Ausnahme (Cr/Cu) übersehen',
        displaySubshells: buildCanonicalSubshells(order, wrongCounts),
        explanation: `${el.name} ist eine Aufbau-Ausnahme! Korrekt ist ${el.symbol === 'Cr' ? '4s¹ 3d⁵ (halbgefüllt)' : '4s¹ 3d¹⁰ (vollbesetzt)'}.`,
        violationChoices: [
          { category: 'exception', label: 'Ausnahme (Cr/Cu) übersehen' },
          { category: 'hund', label: "Hund'sche Regel verletzt" },
          { category: 'pauli', label: 'Pauli-Prinzip verletzt' },
        ],
      };
    });
  }

  // 2. Hund's rule violation (any element with >=2 electrons in p or d and < full capacity)
  const degenSub = canonical.find((s) => {
    const count = s.boxes.reduce((a, b) => a + b.spins.length, 0);
    return s.boxes.length >= 3 && count >= 2 && count <= s.boxes.length;
  });
  if (degenSub) {
    possibleErrors.push(() => {
      const broken = canonical.map((s) => ({
        ...s,
        boxes: s.boxes.map((b) => ({ ...b, spins: [...b.spins] })),
      }));
      const targetSub = broken.find((s) => s.id === degenSub.id)!;
      // Move second box's 'up' into first box as 'down', leaving an empty box while pairing!
      targetSub.boxes[0].spins = ['up', 'down'];
      targetSub.boxes[1].spins = [];
      return {
        isCorrect: false,
        kind: 'orbitals',
        violationCategory: 'hund',
        violationLabel: "Hund'sche Regel verletzt",
        displaySubshells: broken,
        explanation: `Hund'sche Regel verletzt! Im ${degenSub.id}-Unterniveau wurden Elektronen gepaart, obwohl noch leere Kästchen derselben Energie frei waren.`,
        violationChoices: [
          { category: 'hund', label: "Hund'sche Regel verletzt" },
          { category: 'pauli', label: 'Pauli-Prinzip verletzt' },
          { category: 'madelung', label: 'Aufbauprinzip / 4s vor 3d' },
        ],
      };
    });
  }

  // 3. Pauli violation (any box with 2 electrons -> turn into ↑↑)
  const pairedSub = canonical.find((s) => s.boxes.some((b) => b.spins.length === 2));
  if (pairedSub) {
    possibleErrors.push(() => {
      const broken = canonical.map((s) => ({
        ...s,
        boxes: s.boxes.map((b) => ({ ...b, spins: [...b.spins] })),
      }));
      const targetSub = broken.find((s) => s.id === pairedSub.id)!;
      const box = targetSub.boxes.find((b) => b.spins.length === 2)!;
      box.spins = ['up', 'up'];
      return {
        isCorrect: false,
        kind: 'orbitals',
        violationCategory: 'pauli',
        violationLabel: 'Pauli-Prinzip verletzt',
        displaySubshells: broken,
        explanation: `Pauli-Prinzip verletzt! Im ${pairedSub.id}-Orbital stehen zwei Elektronen mit gleichem Spin (↑↑) im selben Kästchen.`,
        violationChoices: [
          { category: 'pauli', label: 'Pauli-Prinzip verletzt' },
          { category: 'hund', label: "Hund'sche Regel verletzt" },
          { category: 'electron_count', label: 'Elektronenzahl falsch' },
        ],
      };
    });
  }

  // 4. Madelung 4s/3d error (neutral d-block element with 4s=2 and 3d < 10)
  if (el.block === 'd' && !el.isException && (el.valenceOrbitals['4s'] ?? 0) === 2 && (el.valenceOrbitals['3d'] ?? 0) < 10) {
    possibleErrors.push(() => {
      const wrongCounts = {
        '4s': 1,
        '3d': (el.valenceOrbitals['3d'] ?? 0) + 1,
      };
      return {
        isCorrect: false,
        kind: 'orbitals',
        violationCategory: 'madelung',
        violationLabel: 'Aufbauprinzip / 4s vor 3d',
        displaySubshells: buildCanonicalSubshells(order, wrongCounts),
        explanation: `Aufbauprinzip verletzt! Bei ${el.name} muss zuerst 4s vollständig (4s²) besetzt werden, bevor 3d weiter aufgefüllt wird.`,
        violationChoices: [
          { category: 'madelung', label: 'Aufbauprinzip / 4s vor 3d' },
          { category: 'hund', label: "Hund'sche Regel verletzt" },
          { category: 'pauli', label: 'Pauli-Prinzip verletzt' },
        ],
      };
    });
  }

  // 5. Fallback: Wrong valence electron count
  possibleErrors.push(() => {
    const brokenCounts = { ...el.valenceOrbitals };
    const lastKey = Object.keys(brokenCounts)[Object.keys(brokenCounts).length - 1];
    const maxCap = lastKey.endsWith('s') ? 2 : lastKey.endsWith('p') ? 6 : 10;
    brokenCounts[lastKey] = brokenCounts[lastKey] < maxCap ? brokenCounts[lastKey] + 1 : brokenCounts[lastKey] - 1;
    return {
      isCorrect: false,
      kind: 'orbitals',
      violationCategory: 'electron_count',
      violationLabel: 'Falsche Elektronenzahl',
      displaySubshells: buildCanonicalSubshells(order, brokenCounts),
      explanation: `Valenzelektronenzahl passt nicht zu ${el.name} (${el.symbol}, Z = ${el.z}).`,
      violationChoices: [
        { category: 'electron_count', label: 'Falsche Elektronenzahl' },
        { category: 'pauli', label: 'Pauli-Prinzip verletzt' },
        { category: 'hund', label: "Hund'sche Regel verletzt" },
      ],
    };
  });

  return rng.pick(possibleErrors)();
}

/**
 * Generate a single task given options, RNG, and task index.
 */
export function generateSingleTask(
  db: ElementsDatabase,
  options: TaskPoolOptions,
  rng: SeededRNG,
  index: number,
  recentSymbols: string[] = []
): GeneratedTask {
  const { level, practiceMode, focus = 'all', onlySymbols, elementStats } = options;
  const { elements, cations } = getEligiblePool(db, level, focus, onlySymbols);

  // Resolve concrete mode when 'mixed'
  let effectiveMode: Exclude<PracticeMode, 'mixed'>;
  if (practiceMode === 'mixed') {
    const cycle: Exclude<PracticeMode, 'mixed'>[] = ['aufbau', 'pse_bridge', 'quantum_debug'];
    effectiveMode = cycle[index % cycle.length];
  } else {
    effectiveMode = practiceMode;
  }

  // Decide concrete task kind
  let kind: ConcreteTaskKind;
  if (effectiveMode === 'aufbau') {
    kind = level === 1 ? 'aufbau_shells' : 'aufbau_orbitals';
  } else if (effectiveMode === 'pse_bridge') {
    kind = level === 1 ? 'pse_bridge_shells' : 'pse_bridge_orbitals';
  } else {
    // quantum_debug
    if (level === 3) {
      // Alternate Swipe Fehlersuche & Quantum Codebreaker
      kind = index % 2 === 0 ? 'quantum_code' : 'swipe_debug';
    } else {
      kind = 'swipe_debug';
    }
  }

  // In Level 3 aufbau_orbitals, include cationChallenges (~30%, or 100% when focus === 'cations')
  let chosenCation: CationChallenge | undefined;
  let el: ElementData;

  if (kind === 'aufbau_orbitals' && level === 3 && cations.length > 0 && (focus === 'cations' || rng.next() < 0.32)) {
    chosenCation = rng.pick(cations);
    el = db.elements.find((e) => e.z === chosenCation!.z) ?? elements[0];
  } else {
    el = pickElementWeighted(elements, rng, elementStats, recentSymbols);
  }

  const id = `task-${index}-${chosenCation ? chosenCation.id : el.symbol}-${Math.floor(rng.next() * 10000)}`;
  const chargeChoices = buildChargeChoices(el, rng);

  if (kind === 'aufbau_shells') {
    return { id, kind, level, element: el, chargeChoices };
  }

  if (kind === 'aufbau_orbitals') {
    const order = getValenceSubshellOrder(el, chosenCation);
    return {
      id,
      kind,
      level,
      element: el,
      cation: chosenCation,
      templateSubshells: createEmptySubshells(order),
      chargeChoices,
    };
  }

  if (kind === 'pse_bridge_shells') {
    return {
      id,
      kind,
      level,
      element: el,
      chargeChoices,
      elementChoices: buildElementChoices(el, elements, rng),
    };
  }

  if (kind === 'pse_bridge_orbitals') {
    const order = getValenceSubshellOrder(el);
    return {
      id,
      kind,
      level,
      element: el,
      displaySubshells: buildCanonicalSubshells(order, el.valenceOrbitals),
      chargeChoices,
      elementChoices: buildElementChoices(el, elements, rng),
    };
  }

  if (kind === 'quantum_code') {
    const order = getValenceSubshellOrder(el);
    const displaySubshells = buildCanonicalSubshells(order, el.valenceOrbitals);
    const targetElectron = chooseTargetElectron(displaySubshells, rng);
    return {
      id,
      kind,
      level,
      element: el,
      displaySubshells,
      targetElectron,
      chargeChoices,
    };
  }

  // swipe_debug
  return {
    id,
    kind: 'swipe_debug',
    level,
    element: el,
    swipe: buildSwipeStatement(el, level, rng),
    chargeChoices,
  };
}

/**
 * Generate a deterministic 15-task Klassen-Duell sequence from a seed.
 */
export function generateDuelTasks(
  db: ElementsDatabase,
  seed: string,
  level: DifficultyLevel,
  count = 15
): GeneratedTask[] {
  const rng = new SeededRNG(`${seed}-L${level}`);
  const tasks: GeneratedTask[] = [];
  const recent: string[] = [];
  for (let i = 0; i < count; i++) {
    const t = generateSingleTask(
      db,
      { level, practiceMode: 'mixed', focus: 'all' },
      rng,
      i,
      recent
    );
    recent.push(t.element.symbol);
    tasks.push(t);
  }
  return tasks;
}
