import {
  DifficultyLevel,
  DuelLeaderboardEntry,
  ElementStat,
  GameMode,
  HighscoreEntry,
  PersistedState,
  PracticeMode,
  RuleCategory,
} from '../types/chemistry';

const STORAGE_KEY = 'quanten_pse_coach_v1_state';
const THEME_KEY = 'quanten_pse_coach_v1_theme';

export interface RankDef {
  id: number;
  title: string;
  minXp: number;
  subtitle: string;
}

export const RANKS: RankDef[] = [
  { id: 1, title: 'Elektronen-Azubi', minXp: 0, subtitle: 'Erste Schritte im Atommodell' },
  { id: 2, title: 'Schalen-Kenner', minXp: 150, subtitle: 'Sicher in Perioden & Hauptgruppen' },
  { id: 3, title: 'Valenz-Scout', minXp: 400, subtitle: 'Oktettregel & Wertigkeiten im Griff' },
  { id: 4, title: 'Orbital-Architekt', minXp: 800, subtitle: 's-, p- und d-Blöcke souverän besetzt' },
  { id: 5, title: 'Quanten-Meister', minXp: 1400, subtitle: 'Quantenzahlen & Ausnahmen gemeistert' },
  { id: 6, title: 'Bohr-Visionär', minXp: 2300, subtitle: 'Höchste Stufe der Atomphysik & Chemie' },
];

export function getCurrentRank(xp: number): { current: RankDef; next: RankDef | null; progressPct: number } {
  let current = RANKS[0];
  let next: RankDef | null = RANKS[1];
  for (let i = 0; i < RANKS.length; i++) {
    if (xp >= RANKS[i].minXp) {
      current = RANKS[i];
      next = RANKS[i + 1] ?? null;
    }
  }
  if (!next) {
    return { current, next: null, progressPct: 100 };
  }
  const span = next.minXp - current.minXp;
  const gained = xp - current.minXp;
  return {
    current,
    next,
    progressPct: Math.max(0, Math.min(100, Math.round((gained / span) * 100))),
  };
}

function createEmptyRuleErrors(): Record<RuleCategory, number> {
  return {
    electron_count: 0,
    pauli: 0,
    hund: 0,
    madelung: 0,
    ionization: 0,
    exception: 0,
    quantum_numbers: 0,
    valence: 0,
    pse_position: 0,
  };
}

export function createDefaultState(): PersistedState {
  return {
    elementStats: {},
    ruleErrors: createEmptyRuleErrors(),
    xp: 0,
    totalSolved: 0,
    totalCorrect: 0,
    bestStreak: 0,
    highscores: [],
    duelBoard: [],
  };
}

export function loadPersistedState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      ...createDefaultState(),
      ...parsed,
      ruleErrors: {
        ...createEmptyRuleErrors(),
        ...(parsed.ruleErrors ?? {}),
      },
      elementStats: parsed.elementStats ?? {},
      highscores: parsed.highscores ?? [],
      duelBoard: parsed.duelBoard ?? [],
    };
  } catch {
    return createDefaultState();
  }
}

export function savePersistedState(state: PersistedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

export function recordAttempt(
  state: PersistedState,
  symbol: string,
  correct: boolean,
  category?: RuleCategory,
  xpGain = 0,
  streak = 0
): PersistedState {
  const prev: ElementStat = state.elementStats[symbol] ?? {
    symbol,
    attempts: 0,
    errors: 0,
    flagged: false,
    lastSeen: 0,
  };

  const nextStat: ElementStat = {
    ...prev,
    attempts: prev.attempts + 1,
    errors: correct ? prev.errors : prev.errors + 1,
    flagged: correct ? false : prev.flagged,
    lastSeen: Date.now(),
  };

  const nextRuleErrors = { ...state.ruleErrors };
  if (!correct && category) {
    nextRuleErrors[category] = (nextRuleErrors[category] ?? 0) + 1;
  }

  return {
    ...state,
    elementStats: {
      ...state.elementStats,
      [symbol]: nextStat,
    },
    ruleErrors: nextRuleErrors,
    xp: state.xp + xpGain,
    totalSolved: state.totalSolved + 1,
    totalCorrect: state.totalCorrect + (correct ? 1 : 0),
    bestStreak: Math.max(state.bestStreak, streak),
  };
}

export function flagElementForReview(state: PersistedState, symbol: string): PersistedState {
  const prev: ElementStat = state.elementStats[symbol] ?? {
    symbol,
    attempts: 0,
    errors: 0,
    flagged: true,
    lastSeen: Date.now(),
  };
  return {
    ...state,
    elementStats: {
      ...state.elementStats,
      [symbol]: {
        ...prev,
        flagged: true,
        lastSeen: Date.now(),
      },
    },
  };
}

export function addHighscore(
  state: PersistedState,
  entry: Omit<HighscoreEntry, 'id' | 'date'>
): PersistedState {
  const newEntry: HighscoreEntry = {
    ...entry,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    date: new Date().toLocaleDateString('de-AT'),
  };
  const updated = [...state.highscores, newEntry]
    .sort((a, b) => b.score - a.score)
    .slice(0, 40);
  return { ...state, highscores: updated };
}

export function addDuelResult(
  state: PersistedState,
  entry: Omit<DuelLeaderboardEntry, 'id' | 'date'>
): PersistedState {
  const newEntry: DuelLeaderboardEntry = {
    ...entry,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    date: new Date().toLocaleDateString('de-AT'),
  };
  const updated = [newEntry, ...state.duelBoard]
    .sort((a, b) => b.score - a.score || a.timeSec - b.timeSec)
    .slice(0, 50);
  return { ...state, duelBoard: updated };
}

export function getProblemSymbols(state: PersistedState): string[] {
  return Object.values(state.elementStats)
    .filter((s) => s.errors > 0 || s.flagged)
    .sort((a, b) => {
      const scoreA = a.errors * 3 + (a.flagged ? 4 : 0);
      const scoreB = b.errors * 3 + (b.flagged ? 4 : 0);
      return scoreB - scoreA;
    })
    .map((s) => s.symbol);
}

export function loadThemePreference(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore
  }
  return 'light'; // Clear, calm "Science-Lab" light mode as default
}

export function saveThemePreference(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

export function formatModeLabel(mode: PracticeMode): string {
  switch (mode) {
    case 'aufbau':
      return 'Aufbau & Besetzen';
    case 'pse_bridge':
      return 'PSE- & Wertigkeits-Brücke';
    case 'quantum_debug':
      return 'Quanten-Code & Fehlersuche';
    case 'mixed':
      return 'Misch-Modus';
  }
}

export function formatGameModeLabel(mode: GameMode): string {
  switch (mode) {
    case 'free':
      return 'Freies Training';
    case 'sprint':
      return '90s-Sprint';
    case 'survival':
      return '3-Leben-Survival';
    case 'duel':
      return 'Klassen-Duell';
  }
}

export function formatLevelShort(level: DifficultyLevel): string {
  if (level === 1) return 'Stufe 1 · SEK 1';
  if (level === 2) return 'Stufe 2 · SEK 2 Basis';
  return 'Stufe 3 · SEK 2 Experte';
}
