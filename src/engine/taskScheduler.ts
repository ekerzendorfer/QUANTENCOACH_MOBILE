import { SeededRNG } from './prng';
import {
  buildSwipeErrorCard,
  getElementBySymbol,
  getElementByZ,
  getQuantumNumberTarget,
  getQuizElements,
} from './quantumEngine';
import type {
  CationChallenge,
  ElementEntry,
  ElementsDatabase,
  FocusFilter,
  LevelId,
  PracticeMode,
  QuantumTask,
  TaskBlueprint,
  WeaknessRecord,
} from '../types/quantum';

export interface SchedulerConfig {
  db: ElementsDatabase;
  level: LevelId;
  practiceMode: PracticeMode;
  focus?: FocusFilter;
  weaknesses?: Record<string, WeaknessRecord>;
  onlyItemIds?: string[];
  rng?: SeededRNG;
}

interface RetryItem {
  blueprint: TaskBlueprint;
  dueAtTurn: number;
}

function fisherYates<T>(arr: readonly T[], rng?: SeededRNG): T[] {
  if (rng) return rng.shuffle(arr);
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function randomFloat(rng?: SeededRNG): number {
  return rng ? rng.next() : Math.random();
}

function matchesFocus(el: ElementEntry, focus: FocusFilter): boolean {
  if (focus === 'all') return true;
  if (focus === 'main_groups') return el.mainGroup !== null;
  if (focus === 'd_block') return el.block === 'd';
  if (focus === 'exceptions') return el.isException;
  if (focus === 'period5') return el.period === 5;
  if (focus === 'cations') return false; // cations handled separately
  return true;
}

/**
 * Strictly filters el.quizEnabled !== false across ALL pools!
 */
function buildEligiblePool(cfg: SchedulerConfig): TaskBlueprint[] {
  const { db, level, practiceMode, focus = 'all', onlyItemIds } = cfg;
  const quizElements = getQuizElements(db); // STRICT: quizEnabled !== false

  const levelElements = quizElements.filter((el) => {
    if (level === 1) return el.level === 1;
    if (level === 2) return el.level <= 2;
    return true; // Level 3 includes all quiz-enabled elements up to Z=54
  });

  // In Level 3, prioritize Level 2 & 3 elements + select Level 1 elements if focus is 'all'
  const baseElements =
    focus === 'all' && level === 3 && (!onlyItemIds || onlyItemIds.length === 0)
      ? levelElements.filter((el) => el.level >= 2 || el.z >= 6)
      : levelElements;

  let filteredElements = baseElements.filter((el) => matchesFocus(el, focus));
  if (filteredElements.length === 0 && focus !== 'cations') {
    filteredElements = quizElements.filter((el) => matchesFocus(el, focus));
  }

  let eligibleCations: CationChallenge[] =
    level === 3 || focus === 'cations'
      ? db.cationChallenges.filter((c) => {
          if (focus === 'period5') return c.period === 5;
          if (focus === 'main_groups') return false;
          return true;
        })
      : [];

  if (onlyItemIds && onlyItemIds.length > 0) {
    const idSet = new Set(onlyItemIds);
    const matchedEls = quizElements.filter((el) => idSet.has(el.symbol));
    const matchedCats = db.cationChallenges.filter((c) => idSet.has(c.id));
    if (matchedEls.length > 0 || matchedCats.length > 0) {
      filteredElements = matchedEls;
      eligibleCations = matchedCats;
    }
  }

  const blueprints: TaskBlueprint[] = [];
  const seenKeys = new Set<string>();

  const pushUnique = (bp: TaskBlueprint) => {
    if (seenKeys.has(bp.taskKey)) return;
    seenKeys.add(bp.taskKey);
    blueprints.push(bp);
  };

  if (practiceMode === 'build' || practiceMode === 'mixed') {
    for (const el of filteredElements) {
      pushUnique({
        taskKey: `build:${el.symbol}`,
        kind: 'build',
        itemId: el.symbol,
        elementId: el.symbol,
      });
    }
    for (const cat of eligibleCations) {
      const parent = getElementByZ(db, cat.z);
      pushUnique({
        taskKey: `build:${cat.id}`,
        kind: 'build',
        itemId: cat.id,
        elementId: parent?.symbol ?? cat.id,
        isCation: true,
      });
    }
  }

  if (practiceMode === 'bridge' || practiceMode === 'mixed') {
    for (const el of filteredElements) {
      pushUnique({
        taskKey: `bridge:${el.symbol}`,
        kind: 'bridge',
        itemId: el.symbol,
        elementId: el.symbol,
      });
    }
    // If focus is strictly 'cations' in bridge mode, gracefully fall back to their parent neutral elements
    if (filteredElements.length === 0 && eligibleCations.length > 0) {
      for (const cat of eligibleCations) {
        const parent = getElementByZ(db, cat.z);
        if (parent && parent.quizEnabled !== false) {
          pushUnique({
            taskKey: `bridge:${parent.symbol}`,
            kind: 'bridge',
            itemId: parent.symbol,
            elementId: parent.symbol,
          });
        }
      }
    }
  }

  if (practiceMode === 'code' || practiceMode === 'mixed') {
    // Error swipe cards for all levels
    for (const el of filteredElements) {
      pushUnique({
        taskKey: `error:${el.symbol}`,
        kind: 'error',
        itemId: el.symbol,
        elementId: el.symbol,
      });
    }
    for (const cat of eligibleCations) {
      const parent = getElementByZ(db, cat.z);
      pushUnique({
        taskKey: `error:${cat.id}`,
        kind: 'error',
        itemId: cat.id,
        elementId: parent?.symbol ?? cat.id,
        isCation: true,
      });
    }
    // Quantum-numbers Codeknacker in Level 3 (n = 1..5!)
    if (level === 3) {
      for (const el of filteredElements) {
        pushUnique({
          taskKey: `code:${el.symbol}`,
          kind: 'code',
          itemId: el.symbol,
          elementId: el.symbol,
        });
      }
    }
  }

  // Fallback if an exotic focus filter yielded empty
  if (blueprints.length === 0) {
    for (const el of quizElements.slice(0, 12)) {
      pushUnique({
        taskKey: `build:${el.symbol}`,
        kind: 'build',
        itemId: el.symbol,
        elementId: el.symbol,
      });
    }
  }

  return blueprints;
}

function buildChargeDistractors(
  el: ElementEntry,
  rng?: SeededRNG
): string[] {
  const correct = el.typicalCharge;
  const pool =
    el.block === 'd'
      ? ['+1', '+2', '+3', '+4', '+5', '+6', '+1 / +2', '+2 / +3']
      : ['+1', '+2', '+3', '4 Bind.', '−3', '−2', '−1', '0', '+2 / +4'];

  const out: string[] = [correct];
  const others = fisherYates(
    pool.filter((p) => p !== correct && !el.acceptedCharges.includes(p)),
    rng
  );
  for (const item of others) {
    if (out.length >= 4) break;
    out.push(item);
  }
  return fisherYates(out, rng);
}

function buildValenceCountOptions(el: ElementEntry, rng?: SeededRNG): number[] {
  const correct = el.valenceElectrons;
  const candidates =
    el.block === 'd'
      ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
      : [1, 2, 3, 4, 5, 6, 7, 8];
  const near = fisherYates(
    candidates.filter((c) => c !== correct),
    rng
  );
  return [correct, ...near.slice(0, 3)].sort((a, b) => a - b);
}

function materializeBlueprint(
  bp: TaskBlueprint,
  db: ElementsDatabase,
  level: LevelId,
  rng?: SeededRNG,
  seqId?: string
): QuantumTask {
  let cation: CationChallenge | undefined;
  let element: ElementEntry | undefined;

  if (bp.isCation) {
    cation = db.cationChallenges.find((c) => c.id === bp.itemId);
    element = cation ? getElementByZ(db, cation.z) : undefined;
  } else {
    element = getElementBySymbol(db, bp.itemId);
  }

  if (!element) {
    element = getQuizElements(db)[0];
  }

  const id = seqId ?? `${bp.taskKey}_${Date.now()}_${Math.floor(randomFloat(rng) * 1e5)}`;

  if (bp.kind === 'bridge') {
    const askCharge = randomFloat(rng) < 0.52;
    return {
      id,
      blueprint: bp,
      kind: 'bridge',
      level,
      element,
      bridgeAskCharge: askCharge,
      valenceOptions: buildValenceCountOptions(element, rng),
      chargeOptions: buildChargeDistractors(element, rng),
    };
  }

  if (bp.kind === 'code') {
    return {
      id,
      blueprint: bp,
      kind: 'code',
      level,
      element,
      quantumTarget: getQuantumNumberTarget(element),
    };
  }

  if (bp.kind === 'error') {
    return {
      id,
      blueprint: bp,
      kind: 'error',
      level,
      element,
      cation,
      swipeCard: buildSwipeErrorCard(element, level, randomFloat(rng), cation),
    };
  }

  return {
    id,
    blueprint: bp,
    kind: 'build',
    level,
    element,
    cation,
  };
}

/**
 * Deck-based TaskScheduler (sampling WITHOUT replacement):
 * - Every taskKey appears AT MOST ONCE in a deck cycle
 * - Known weak items are weighted into the front half of the initial deck
 * - Correctly solved tasks (without Spickzettel) go to solvedKeys and do not repeat until full deck finishes
 * - Mistakes or Spickzettel usage schedule the task in retryQueue with cooldown spacing
 * - In mixed mode, prefers elements not in recentElementIds (last 3), shrinking gracefully for small pools
 */
export class TaskScheduler {
  private readonly cfg: SchedulerConfig;
  private readonly masterPool: TaskBlueprint[];
  private deck: TaskBlueprint[] = [];
  private solvedKeys = new Set<string>();
  private retryQueue: RetryItem[] = [];
  private recentElementIds: string[] = [];
  private lastTwoTaskKeys: string[] = [];
  private currentTurn = 0;

  constructor(cfg: SchedulerConfig) {
    this.cfg = cfg;
    this.masterPool = buildEligiblePool(cfg);
    this.deck = this.buildShuffledDeck(true);
  }

  public get poolSize(): number {
    return this.masterPool.length;
  }

  private buildShuffledDeck(prioritizeWeaknesses: boolean): TaskBlueprint[] {
    const { weaknesses, rng } = this.cfg;
    if (!prioritizeWeaknesses || !weaknesses) {
      return fisherYates(this.masterPool, rng);
    }

    const weakBps: TaskBlueprint[] = [];
    const normalBps: TaskBlueprint[] = [];

    for (const bp of this.masterPool) {
      const rec = weaknesses[bp.itemId];
      if (rec && (rec.mistakes > 0 || rec.hintsUsed > 0) && rec.streak < 3) {
        weakBps.push(bp);
      } else {
        normalBps.push(bp);
      }
    }

    const shuffledWeak = fisherYates(weakBps, rng);
    const shuffledNormal = fisherYates(normalBps, rng);

    // Place weak items preferentially in the front half (still uniquely once!)
    const frontCount = Math.max(shuffledWeak.length, Math.ceil(this.masterPool.length / 2));
    const frontFillNeeded = Math.max(0, frontCount - shuffledWeak.length);
    const frontHalf = fisherYates(
      [...shuffledWeak, ...shuffledNormal.slice(0, frontFillNeeded)],
      rng
    );
    const backHalf = shuffledNormal.slice(frontFillNeeded);

    return [...frontHalf, ...backHalf];
  }

  private refillDeck(): void {
    this.solvedKeys.clear();
    const fresh = this.buildShuffledDeck(false);

    // Avoid repeating the last 2 tasks right at the deck boundary (when poolSize > 2)
    if (fresh.length > 2 && this.lastTwoTaskKeys.length > 0) {
      for (let i = 0; i < Math.min(2, fresh.length); i++) {
        if (this.lastTwoTaskKeys.includes(fresh[i].taskKey)) {
          const swapIdx = fresh.findIndex(
            (bp, idx) => idx >= 2 && !this.lastTwoTaskKeys.includes(bp.taskKey)
          );
          if (swapIdx !== -1) {
            [fresh[i], fresh[swapIdx]] = [fresh[swapIdx], fresh[i]];
          }
        }
      }
    }

    this.deck = fresh;
  }

  public nextTask(): QuantumTask {
    this.currentTurn += 1;
    const lastKey = this.lastTwoTaskKeys[this.lastTwoTaskKeys.length - 1];

    // 1. Check retryQueue for any due item (not immediately back-to-back unless poolSize === 1)
    const dueIdx = this.retryQueue.findIndex(
      (item) =>
        item.dueAtTurn <= this.currentTurn &&
        (this.masterPool.length <= 1 || item.blueprint.taskKey !== lastKey)
    );

    let chosen: TaskBlueprint | null = null;

    if (dueIdx !== -1) {
      chosen = this.retryQueue[dueIdx].blueprint;
      this.retryQueue.splice(dueIdx, 1);
    } else {
      // Prune any already solved items from deck
      this.deck = this.deck.filter((bp) => !this.solvedKeys.has(bp.taskKey));

      if (this.deck.length === 0) {
        // Also check if retryQueue still has pending items before full refill
        if (this.retryQueue.length > 0) {
          this.retryQueue.sort((a, b) => a.dueAtTurn - b.dueAtTurn);
          chosen = this.retryQueue.shift()!.blueprint;
        } else {
          this.refillDeck();
        }
      }

      if (!chosen && this.deck.length > 0) {
        // Step down element spacing from 3 -> 2 -> 1 -> 0 so small pools never loop or stall
        const maxGap = Math.min(3, Math.max(0, this.masterPool.length - 1));
        let pickIdx = -1;

        for (let gap = maxGap; gap >= 0; gap--) {
          const blockedEls = new Set(this.recentElementIds.slice(-gap));
          const blockedKeys = gap > 0 ? new Set(this.lastTwoTaskKeys.slice(-Math.min(2, gap))) : new Set<string>();
          pickIdx = this.deck.findIndex(
            (bp) =>
              (gap === 0 || !blockedEls.has(bp.elementId)) &&
              !blockedKeys.has(bp.taskKey)
          );
          if (pickIdx !== -1) break;
        }

        if (pickIdx === -1) pickIdx = 0;
        chosen = this.deck[pickIdx];
        this.deck.splice(pickIdx, 1);
      }
    }

    if (!chosen) {
      chosen = this.masterPool[0];
    }

    this.lastTwoTaskKeys = [...this.lastTwoTaskKeys, chosen.taskKey].slice(-2);
    this.recentElementIds = [...this.recentElementIds, chosen.elementId].slice(-3);

    return materializeBlueprint(chosen, this.cfg.db, this.cfg.level, this.cfg.rng);
  }

  /**
   * Call after user completes a task:
   * - Correct & no Spickzettel -> solvedKeys (no repeat in current deck cycle)
   * - Mistake OR Spickzettel -> retryQueue with cooldown spacing
   */
  public recordOutcome(
    blueprint: TaskBlueprint,
    isCorrect: boolean,
    usedHint: boolean
  ): void {
    // Remove any older retry entry for this key
    this.retryQueue = this.retryQueue.filter(
      (item) => item.blueprint.taskKey !== blueprint.taskKey
    );

    if (isCorrect && !usedHint) {
      this.solvedKeys.add(blueprint.taskKey);
      return;
    }

    // Wrong answer or Spickzettel used -> schedule spaced retry
    const n = this.masterPool.length;
    const cooldown =
      n <= 1 ? 1 : n >= 6 ? Math.min(4, Math.max(3, n >= 8 ? 4 : 3)) : Math.min(4, Math.max(2, n - 1));

    this.retryQueue.push({
      blueprint,
      dueAtTurn: this.currentTurn + cooldown,
    });
  }
}

/**
 * Deterministic 15-task Klassen-Duell deck WITHOUT replacement (via SeededRNG).
 * Strictly filters quizEnabled !== false!
 */
export function generateDuelDeck(
  db: ElementsDatabase,
  level: LevelId,
  seed: string,
  focus: FocusFilter = 'all'
): QuantumTask[] {
  const rng = new SeededRNG(seed);
  const pool = buildEligiblePool({
    db,
    level,
    practiceMode: 'mixed',
    focus,
    rng,
  });

  const targetCount = 15;
  const chosenBlueprints: TaskBlueprint[] = [];
  let bag = rng.shuffle(pool);

  while (chosenBlueprints.length < targetCount && pool.length > 0) {
    if (bag.length === 0) {
      bag = rng.shuffle(pool);
      const lastKey = chosenBlueprints[chosenBlueprints.length - 1]?.taskKey;
      if (bag.length > 1 && bag[0].taskKey === lastKey) {
        [bag[0], bag[1]] = [bag[1], bag[0]];
      }
    }

    // Prefer distinct elements over last 2 picks while drawing without replacement
    const recentEls = new Set(chosenBlueprints.slice(-2).map((b) => b.elementId));
    let idx = bag.findIndex((b) => !recentEls.has(b.elementId));
    if (idx === -1) idx = 0;

    chosenBlueprints.push(bag[idx]);
    bag.splice(idx, 1);
  }

  return chosenBlueprints.map((bp, i) =>
    materializeBlueprint(bp, db, level, rng, `${seed}_t${i}`)
  );
}
