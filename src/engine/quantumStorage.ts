import type {
  DuelLeaderboardEntry,
  HighscoreEntry,
  PersistedQuantumState,
  QuantumErrorCategory,
} from '../types/quantum';

const STORAGE_KEY = 'quanten_pse_coach_v1_state';

export const QUANTUM_ERROR_META: Record<
  QuantumErrorCategory,
  { label: string; tip: string }
> = {
  hund: {
    label: "Hund'sche Regel",
    tip: 'Energiegleiche p- und d-Kästchen immer zuerst einzeln (↑ ↑ ↑) besetzen, bevor ein zweites Elektron (↑↓) dazu kommt.',
  },
  pauli: {
    label: 'Pauli-Prinzip',
    tip: 'In einem Orbitalkästchen passen maximal 2 Elektronen mit entgegengesetztem Spin (↑↓).',
  },
  madelung: {
    label: 'Aufbau / Madelung',
    tip: '4s wird vor 3d und 5s vor 4d besetzt. Prüfe Periode und Block im Mini-PSE!',
  },
  exception: {
    label: 'Ausnahmen (Cr/Cu/Mo/Pd/Ag)',
    tip: 'Halbgefüllte (d⁵: Cr, Mo) und vollbesetzte d-Unterschalen (d¹⁰: Cu, Ag, Pd 5s⁰ 4d¹⁰) sind besonders stabil.',
  },
  cation: {
    label: 'Kationen-Ionisation',
    tip: 'Übergangsmetalle geben immer zuerst ihre äußeren 4s- bzw. 5s-Elektronen ab, erst danach 3d/4d!',
  },
  valence: {
    label: 'Valenz & Wertigkeit',
    tip: 'Hauptgruppennummer = Valenzelektronen. Metalle geben ab (+), Nichtmetalle ergänzen zum Oktett (−).',
  },
  quantum_numbers: {
    label: 'Quantenzahlen (n, l, mₗ, mₛ)',
    tip: 'n = Hauptschale (1–5), l = 0(s) / 1(p) / 2(d), mₗ = Kästchenposition (−l…+l), mₛ = Spin (+½ ↑ / −½ ↓).',
  },
};

export interface RankDef {
  id: string;
  name: string;
  minXp: number;
  subtitle: string;
}

export const QUANTUM_RANKS: RankDef[] = [
  { id: 'scout', name: 'Schalen-Scout', minXp: 0, subtitle: 'Beherrscht K-, L-, M-, N-Schalen' },
  { id: 'pilot', name: 'PSE-Navigator', minXp: 150, subtitle: 'Liest Blöcke und Valenzen direkt ab' },
  { id: 'architect', name: 'Orbital-Architekt', minXp: 400, subtitle: 'Besetzt s-, p- und d-Kästchen sicher' },
  { id: 'hunter', name: 'Ausnahmen-Jäger', minXp: 800, subtitle: 'Durchschaut Cr, Cu, Mo, Pd, Ag & Kationen' },
  { id: 'coder', name: 'Quanten-Codeknacker', minXp: 1350, subtitle: 'Ordnet n, l, mₗ, mₛ bis zur 5. Periode zu' },
  { id: 'master', name: 'Quanten-Meister', minXp: 2100, subtitle: 'Matura-Reife in Atombau & PSE' },
];

export function getRankForXp(xp: number): {
  current: RankDef;
  next: RankDef | null;
  progress: number;
} {
  let idx = 0;
  for (let i = 0; i < QUANTUM_RANKS.length; i++) {
    if (xp >= QUANTUM_RANKS[i].minXp) idx = i;
  }
  const current = QUANTUM_RANKS[idx];
  const next = QUANTUM_RANKS[idx + 1] ?? null;
  if (!next) return { current, next: null, progress: 1 };
  const progress = Math.max(0, Math.min(1, (xp - current.minXp) / (next.minXp - current.minXp)));
  return { current, next, progress };
}

export function createInitialQuantumState(): PersistedQuantumState {
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;

  return {
    darkMode: Boolean(prefersDark),
    xp: 0,
    totalSolved: 0,
    totalCorrect: 0,
    bestCombo: 0,
    weaknesses: {},
    categoryErrors: {
      hund: 0,
      pauli: 0,
      madelung: 0,
      exception: 0,
      cation: 0,
      valence: 0,
      quantum_numbers: 0,
    },
    highscores: [],
    duelLeaderboard: [],
  };
}

export function loadQuantumState(): PersistedQuantumState {
  const fallback = createInitialQuantumState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedQuantumState>;
    return {
      ...fallback,
      ...parsed,
      weaknesses: parsed.weaknesses ?? {},
      categoryErrors: {
        ...fallback.categoryErrors,
        ...(parsed.categoryErrors ?? {}),
      },
      highscores: Array.isArray(parsed.highscores) ? parsed.highscores : [],
      duelLeaderboard: Array.isArray(parsed.duelLeaderboard) ? parsed.duelLeaderboard : [],
    };
  } catch {
    return fallback;
  }
}

export function saveQuantumState(state: PersistedQuantumState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore private mode quota errors
  }
}

export function recordQuantumAttempt(
  state: PersistedQuantumState,
  opts: {
    itemId: string;
    label: string;
    isCorrect: boolean;
    xpGain: number;
    combo: number;
    errorCategory?: QuantumErrorCategory;
    usedHint?: boolean;
  }
): PersistedQuantumState {
  const prev = state.weaknesses[opts.itemId] ?? {
    itemId: opts.itemId,
    label: opts.label,
    mistakes: 0,
    hintsUsed: 0,
    streak: 0,
    lastSeen: 0,
  };

  const nextWeakness = {
    ...prev,
    label: opts.label,
    mistakes: opts.isCorrect ? prev.mistakes : prev.mistakes + 1,
    hintsUsed: opts.usedHint ? prev.hintsUsed + 1 : prev.hintsUsed,
    streak: opts.isCorrect && !opts.usedHint ? prev.streak + 1 : 0,
    lastSeen: Date.now(),
  };

  const nextCatErrors = { ...state.categoryErrors };
  if (!opts.isCorrect && opts.errorCategory) {
    nextCatErrors[opts.errorCategory] = (nextCatErrors[opts.errorCategory] ?? 0) + 1;
  }

  return {
    ...state,
    xp: state.xp + opts.xpGain,
    totalSolved: state.totalSolved + 1,
    totalCorrect: state.totalCorrect + (opts.isCorrect ? 1 : 0),
    bestCombo: Math.max(state.bestCombo, opts.combo),
    weaknesses: {
      ...state.weaknesses,
      [opts.itemId]: nextWeakness,
    },
    categoryErrors: nextCatErrors,
  };
}

export function recordSpickzettelUsage(
  state: PersistedQuantumState,
  itemId: string,
  label: string
): PersistedQuantumState {
  const prev = state.weaknesses[itemId] ?? {
    itemId,
    label,
    mistakes: 0,
    hintsUsed: 0,
    streak: 0,
    lastSeen: 0,
  };
  return {
    ...state,
    weaknesses: {
      ...state.weaknesses,
      [itemId]: {
        ...prev,
        label,
        hintsUsed: prev.hintsUsed + 1,
        streak: 0,
        lastSeen: Date.now(),
      },
    },
  };
}

export function addHighscore(
  state: PersistedQuantumState,
  entry: Omit<HighscoreEntry, 'id' | 'date'>
): PersistedQuantumState {
  const nextEntry: HighscoreEntry = {
    ...entry,
    id: `hs_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    date: Date.now(),
  };
  const nextList = [nextEntry, ...state.highscores]
    .sort((a, b) => b.score - a.score || b.accuracy - a.accuracy)
    .slice(0, 30);
  return { ...state, highscores: nextList };
}

export function addDuelLeaderboardEntry(
  state: PersistedQuantumState,
  entry: Omit<DuelLeaderboardEntry, 'id' | 'date'>
): PersistedQuantumState {
  const nextEntry: DuelLeaderboardEntry = {
    ...entry,
    id: `dl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    date: Date.now(),
  };
  const nextList = [nextEntry, ...state.duelLeaderboard]
    .sort((a, b) => b.score - a.score || a.timeSec - b.timeSec)
    .slice(0, 40);
  return { ...state, duelLeaderboard: nextList };
}

export function getWeakItemIds(state: PersistedQuantumState): string[] {
  return Object.values(state.weaknesses)
    .filter((w) => (w.mistakes > 0 || w.hintsUsed > 0) && w.streak < 3)
    .sort((a, b) => b.mistakes * 2 + b.hintsUsed - (a.mistakes * 2 + a.hintsUsed))
    .map((w) => w.itemId);
}
