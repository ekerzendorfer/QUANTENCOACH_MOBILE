export type BlockType = 's' | 'p' | 'd';
export type DifficultyLevel = 1 | 2 | 3;
export type PracticeMode = 'aufbau' | 'pse_bridge' | 'quantum_debug' | 'mixed';
export type GameMode = 'free' | 'sprint' | 'survival' | 'duel';
export type FocusFilter = 'all' | 'main_groups' | 'd_block' | 'cations';
export type NavTab = 'practice' | 'duel' | 'weaknesses' | 'ranks';

export type Spin = 'up' | 'down';

export interface ElementData {
  z: number;
  symbol: string;
  name: string;
  period: number;
  iupacGroup: number;
  mainGroup: number | null;
  block: BlockType;
  level: DifficultyLevel;
  shells: number[];
  coreLabel: string;
  valenceOrbitals: Record<string, number>;
  valenceElectrons: number;
  typicalCharge: string;
  acceptedCharges: string[];
  covalentValence: number;
  valenceInfo: string;
  isException: boolean;
  hint: string;
}

export interface CationChallenge {
  id: string;
  z: number;
  symbol: string;
  name: string;
  charge: number;
  coreLabel: string;
  valenceOrbitals: Record<string, number>;
  level: DifficultyLevel;
  hint: string;
}

export interface ElementsDatabase {
  meta: {
    version: string;
    levels: Record<string, string>;
  };
  elements: ElementData[];
  cationChallenges: CationChallenge[];
}

export interface OrbitalBox {
  ml: number;
  spins: Spin[];
}

export interface SubshellState {
  id: string; // e.g. '4s', '3d', '2p'
  n: number;
  l: number; // 0=s, 1=p, 2=d
  block: BlockType;
  boxes: OrbitalBox[];
}

export interface QuantumNumbers {
  n: number;
  l: number;
  ml: number;
  ms: '+½' | '−½';
}

export type RuleCategory =
  | 'electron_count'
  | 'pauli'
  | 'hund'
  | 'madelung'
  | 'ionization'
  | 'exception'
  | 'quantum_numbers'
  | 'valence'
  | 'pse_position';

export const RULE_CATEGORY_LABELS: Record<RuleCategory, string> = {
  electron_count: 'Elektronenzahl',
  pauli: 'Pauli-Prinzip',
  hund: "Hund'sche Regel",
  madelung: 'Aufbauprinzip (Madelung)',
  ionization: 'Übergangsmetall-Ionisation',
  exception: 'Ausnahme (Cr / Cu)',
  quantum_numbers: 'Quantenzahlen',
  valence: 'Wertigkeit & Oktett',
  pse_position: 'PSE-Stellung',
};

export interface DiagnosticResult {
  ok: boolean;
  category?: RuleCategory;
  title: string;
  message: string;
  valenceSummary?: string;
}

export interface TargetElectronRef {
  subshellId: string;
  boxIndex: number;
  spinIndex: number;
  quantum: QuantumNumbers;
}

export type ConcreteTaskKind =
  | 'aufbau_shells'
  | 'aufbau_orbitals'
  | 'pse_bridge_shells'
  | 'pse_bridge_orbitals'
  | 'swipe_debug'
  | 'quantum_code';

export interface SwipeStatement {
  isCorrect: boolean;
  violationCategory?: RuleCategory;
  violationLabel?: string;
  explanation: string;
  kind: 'shells' | 'orbitals' | 'quantum_set' | 'valence_claim';
  displayShells?: number[];
  displaySubshells?: SubshellState[];
  displayQuantum?: { n: number; l: number; ml: number; ms: string };
  displayChargeClaim?: string;
  violationChoices: { category: RuleCategory; label: string }[];
}

export interface GeneratedTask {
  id: string;
  kind: ConcreteTaskKind;
  level: DifficultyLevel;
  element: ElementData;
  cation?: CationChallenge;
  /** Pre-populated subshells for display modes (PSE bridge, Quantum code) */
  displaySubshells?: SubshellState[];
  /** Empty template subshells for interactive orbital filling */
  templateSubshells?: SubshellState[];
  /** Target electron highlighted for Quantum Codebreaker */
  targetElectron?: TargetElectronRef;
  /** Multiple-choice charge options */
  chargeChoices: string[];
  /** Distractor element symbols for PSE bridge quick-chips */
  elementChoices?: ElementData[];
  /** Swipe Fehlersuche payload */
  swipe?: SwipeStatement;
}

export interface ElementStat {
  symbol: string;
  attempts: number;
  errors: number;
  flagged: boolean;
  lastSeen: number;
}

export interface HighscoreEntry {
  id: string;
  level: DifficultyLevel;
  gameMode: GameMode;
  practiceMode: PracticeMode;
  score: number;
  accuracy: number;
  date: string;
}

export interface DuelLeaderboardEntry {
  id: string;
  seed: string;
  playerName: string;
  level: DifficultyLevel;
  score: number;
  correct: number;
  total: number;
  timeSec: number;
  date: string;
}

export interface PersistedState {
  elementStats: Record<string, ElementStat>;
  ruleErrors: Record<RuleCategory, number>;
  xp: number;
  totalSolved: number;
  totalCorrect: number;
  bestStreak: number;
  highscores: HighscoreEntry[];
  duelBoard: DuelLeaderboardEntry[];
}
