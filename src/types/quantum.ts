export type LevelId = 1 | 2 | 3;

export type BlockType = 's' | 'p' | 'd';

export interface ElementEntry {
  z: number;
  symbol: string;
  name: string;
  period: number;
  iupacGroup: number;
  mainGroup: number | null;
  block: BlockType;
  level: LevelId;
  quizEnabled?: boolean;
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
  period: number;
  charge: number;
  coreLabel: string;
  valenceOrbitals: Record<string, number>;
  level: LevelId;
  hint: string;
}

export interface ElementsDatabase {
  meta: {
    version: string;
    levels: Record<string, string>;
  };
  elements: ElementEntry[];
  cationChallenges: CationChallenge[];
}

export type PracticeMode = 'build' | 'bridge' | 'code' | 'mixed';

export type GameMode = 'free' | 'sprint' | 'survival';

export type FocusFilter =
  | 'all'
  | 'main_groups'
  | 'd_block'
  | 'exceptions'
  | 'cations'
  | 'period5';

export type NavTab = 'practice' | 'duel' | 'weakness' | 'ranks';

export type QuantumErrorCategory =
  | 'hund'
  | 'pauli'
  | 'madelung'
  | 'exception'
  | 'cation'
  | 'valence'
  | 'quantum_numbers';

export type SwipeErrorReason =
  | 'hund'
  | 'pauli'
  | 'madelung'
  | 'valence'
  | 'exception';

export type TaskKind = 'build' | 'bridge' | 'error' | 'code';

export interface TaskBlueprint {
  taskKey: string;
  kind: TaskKind;
  itemId: string;
  elementId: string; // base element symbol for spacing (e.g. 'Fe' for Fe2+)
  isCation?: boolean;
}

export interface QuantumNumbersSpec {
  subshell: string;
  n: number;
  l: 0 | 1 | 2;
  ml: number;
  ms: '+1/2' | '-1/2';
  boxIndex: number;
  boxes: number[]; // visual occupancy of that subshell
}

export interface SwipeErrorCardData {
  claimTitle: string;
  claimNotation: string;
  claimBoxes?: Record<string, number[]>;
  isCorrect: boolean;
  reasonCategory: SwipeErrorReason | null;
  explanation: string;
}

export interface QuantumTask {
  id: string;
  blueprint: TaskBlueprint;
  kind: TaskKind;
  level: LevelId;
  element: ElementEntry;
  cation?: CationChallenge;
  // Bridge mode options
  bridgeAskCharge?: boolean;
  valenceOptions?: number[];
  chargeOptions?: string[];
  // Codecracker target
  quantumTarget?: QuantumNumbersSpec;
  // Error swipe card
  swipeCard?: SwipeErrorCardData;
}

export interface WeaknessRecord {
  itemId: string;
  label: string;
  mistakes: number;
  hintsUsed: number;
  streak: number;
  lastSeen: number;
}

export interface HighscoreEntry {
  id: string;
  date: number;
  level: LevelId;
  practiceMode: PracticeMode;
  gameMode: GameMode | 'duel';
  score: number;
  accuracy: number;
  solved: number;
  seed?: string;
}

export interface DuelLeaderboardEntry {
  id: string;
  name: string;
  seed: string;
  level: LevelId;
  score: number;
  accuracy: number;
  timeSec: number;
  date: number;
}

export interface PersistedQuantumState {
  darkMode: boolean;
  xp: number;
  totalSolved: number;
  totalCorrect: number;
  bestCombo: number;
  weaknesses: Record<string, WeaknessRecord>;
  categoryErrors: Record<QuantumErrorCategory, number>;
  highscores: HighscoreEntry[];
  duelLeaderboard: DuelLeaderboardEntry[];
}

export interface TeacherPreset {
  level: LevelId;
  practiceMode: PracticeMode;
  focus: FocusFilter;
}
