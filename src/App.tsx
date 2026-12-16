import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Atom,
  Award,
  BookMarked,
  Download,
  Moon,
  Settings,
  Sun,
  Swords,
  WifiOff,
} from 'lucide-react';
import { DuelTab } from './components/DuelTab';
import { ExerciseSession, SessionSummary } from './components/ExerciseSession';
import { PracticeHome } from './components/PracticeHome';
import { RanksTab } from './components/RanksTab';
import { TeacherPresetModal } from './components/TeacherPresetModal';
import { WeaknessTab } from './components/WeaknessTab';
import {
  addDuelResult,
  addHighscore,
  createDefaultState,
  flagElementForReview,
  getProblemSymbols,
  loadPersistedState,
  loadThemePreference,
  recordAttempt,
  savePersistedState,
  saveThemePreference,
} from './engine/storage';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  DifficultyLevel,
  ElementsDatabase,
  FocusFilter,
  GameMode,
  NavTab,
  PersistedState,
  PracticeMode,
  RuleCategory,
} from './types/chemistry';
import { haptics } from './utils/haptics';

interface ActiveSessionConfig {
  level: DifficultyLevel;
  practiceMode: PracticeMode;
  gameMode: GameMode;
  focus: FocusFilter;
  onlySymbols?: string[];
  duelSeed?: string;
}

export default function App() {
  const [db, setDb] = useState<ElementsDatabase | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadThemePreference());
  const [state, setState] = useState<PersistedState>(() => loadPersistedState());

  // Navigation & Training configuration
  const [activeTab, setActiveTab] = useState<NavTab>('practice');
  const [level, setLevel] = useState<DifficultyLevel>(1);
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('aufbau');
  const [gameMode, setGameMode] = useState<Exclude<GameMode, 'duel'>>('free');
  const [focus, setFocus] = useState<FocusFilter>('all');

  const [activeSession, setActiveSession] = useState<ActiveSessionConfig | null>(null);
  const [presetModalOpen, setPresetModalOpen] = useState(false);

  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, install } = usePWAInstall();

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveThemePreference(theme);
  }, [theme]);

  // Persist user progress to localStorage
  useEffect(() => {
    savePersistedState(state);
  }, [state]);

  // Load ./elements_db.json (strictly relative path for GitHub Pages)
  useEffect(() => {
    let mounted = true;
    fetch('./elements_db.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<ElementsDatabase>;
      })
      .then((data) => {
        if (mounted) setDb(data);
      })
      .catch(() => {
        if (mounted) {
          setLoadError('Element-Datenbank (./elements_db.json) konnte nicht geladen werden.');
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Read optional Teacher Preset URL parameters (?level=2&mode=aufbau&focus=d_block)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const lv = Number(params.get('level'));
    const md = params.get('mode') as PracticeMode | null;
    const fc = params.get('focus') as FocusFilter | null;

    if (lv === 1 || lv === 2 || lv === 3) setLevel(lv);
    if (md && ['aufbau', 'pse_bridge', 'quantum_debug', 'mixed'].includes(md)) {
      setPracticeMode(md);
    }
    if (fc && ['all', 'main_groups', 'd_block', 'cations'].includes(fc)) {
      setFocus(fc);
    }
  }, []);

  const handleRecordAttempt = useCallback(
    (
      symbol: string,
      correct: boolean,
      category: RuleCategory | undefined,
      xpGain: number,
      streak: number
    ) => {
      setState((prev) => recordAttempt(prev, symbol, correct, category, xpGain, streak));
    },
    []
  );

  const handleFlagElement = useCallback((symbol: string) => {
    setState((prev) => flagElementForReview(prev, symbol));
  }, []);

  const handleFinishSession = useCallback((summary: SessionSummary) => {
    if (summary.gameMode !== 'free' && summary.score > 0) {
      const accuracy =
        summary.total > 0 ? Math.round((summary.correct / summary.total) * 100) : 0;
      setState((prev) =>
        addHighscore(prev, {
          level: summary.level,
          gameMode: summary.gameMode,
          practiceMode: summary.practiceMode,
          score: summary.score,
          accuracy,
        })
      );
    }
  }, []);

  const handleSaveDuelScore = useCallback((playerName: string, summary: SessionSummary) => {
    if (!summary.duelSeed) return;
    setState((prev) =>
      addDuelResult(prev, {
        seed: summary.duelSeed!,
        playerName,
        level: summary.level,
        score: summary.score,
        correct: summary.correct,
        total: 15,
        timeSec: summary.timeSec,
      })
    );
  }, []);

  const handleApplyPreset = (
    nextLevel: DifficultyLevel,
    nextMode: PracticeMode,
    nextFocus: FocusFilter
  ) => {
    setLevel(nextLevel);
    setPracticeMode(nextMode);
    setFocus(nextFocus);
    setActiveTab('practice');
    setActiveSession({
      level: nextLevel,
      practiceMode: nextMode,
      gameMode: 'free',
      focus: nextFocus,
    });
  };

  const problemCount = getProblemSymbols(state).length;

  return (
    <div className="h-dvh flex flex-col overflow-hidden bg-slate-50 dark:bg-[#0b1120] text-slate-900 dark:text-slate-100">
      {/* FIXED COMPACT HEADER (~48px) */}
      <header className="shrink-0 h-12 px-3 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#131c31]/95 backdrop-blur-md z-40">
        <div className="max-w-lg lg:max-w-4xl mx-auto h-full flex items-center justify-between gap-2">
          {/* Brand Logo + Title + v1.0 */}
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              setActiveSession(null);
              setActiveTab('practice');
            }}
            className="flex items-center gap-2 min-w-0 text-left"
          >
            <span className="w-7 h-7 rounded-lg bg-[#4f46e5] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Atom className="w-4 h-4" />
            </span>
            <span className="font-extrabold text-sm tracking-tight text-slate-900 dark:text-white whitespace-nowrap truncate">
              QUANTEN-COACH
            </span>
            <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 whitespace-nowrap shrink-0">
              v1.1
            </span>
          </button>

          {/* Header Controls: Install (when available), Dark Mode Toggle, Teacher Preset Gear */}
          <div className="flex items-center gap-1 shrink-0">
            {isInstallable && !isInstalled && (
              <button
                type="button"
                onClick={install}
                aria-label="App installieren"
                title="Als Offline-App installieren"
                className="h-9 px-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-[#4f46e5] dark:text-indigo-300 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap active:scale-95 transition-transform"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">App</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
              }}
              aria-label={theme === 'dark' ? 'Heller Modus' : 'Dunkler Modus'}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                setPresetModalOpen(true);
              }}
              aria-label="Lehrkraft-Preset & Einstellungen"
              className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Subtle Offline Indicator Banner (only visible when browser is offline) */}
      {!isOnline && (
        <div className="shrink-0 bg-amber-500 text-white text-[11px] font-semibold py-1 px-3 flex items-center justify-center gap-1.5">
          <WifiOff className="w-3.5 h-3.5" />
          <span>Offline-Modus aktiv – alle Aufgaben laufen lokal.</span>
        </div>
      )}

      {/* SCROLLABLE MIDDLE VIEWPORT (Compact enough for no-scroll on mobile) */}
      <main className="flex-1 overflow-y-auto overscroll-contain">
        {loadError ? (
          <div className="max-w-md mx-auto p-6 text-center">
            <p className="text-sm font-bold text-rose-600 dark:text-rose-400">{loadError}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-3 px-4 py-2 rounded-xl bg-[#4f46e5] text-white text-xs font-bold"
            >
              Neu laden
            </button>
          </div>
        ) : !db ? (
          <div className="h-full flex items-center justify-center text-xs text-slate-400">
            Lade Element-Datenbank…
          </div>
        ) : activeSession ? (
          <ExerciseSession
            db={db}
            level={activeSession.level}
            practiceMode={activeSession.practiceMode}
            gameMode={activeSession.gameMode}
            focus={activeSession.focus}
            onlySymbols={activeSession.onlySymbols}
            duelSeed={activeSession.duelSeed}
            elementStats={state.elementStats}
            onRecordAttempt={handleRecordAttempt}
            onFlagElement={handleFlagElement}
            onFinishSession={handleFinishSession}
            onSaveDuelScore={handleSaveDuelScore}
            onExit={() => setActiveSession(null)}
          />
        ) : activeTab === 'practice' ? (
          <PracticeHome
            level={level}
            practiceMode={practiceMode}
            gameMode={gameMode}
            focus={focus}
            onChangeLevel={(lv) => {
              setLevel(lv);
              if (lv === 1 && (focus === 'd_block' || focus === 'cations')) setFocus('all');
              if (lv === 2 && focus === 'cations') setFocus('all');
            }}
            onChangePracticeMode={setPracticeMode}
            onChangeGameMode={setGameMode}
            onClearFocus={() => setFocus('all')}
            onStart={() =>
              setActiveSession({
                level,
                practiceMode,
                gameMode,
                focus,
              })
            }
          />
        ) : activeTab === 'duel' ? (
          <DuelTab
            defaultLevel={level}
            duelBoard={state.duelBoard}
            onStartDuel={(seed, duelLevel) => {
              setActiveSession({
                level: duelLevel,
                practiceMode: 'mixed',
                gameMode: 'duel',
                focus: 'all',
                duelSeed: seed,
              });
            }}
            onClearBoard={() => setState((prev) => ({ ...prev, duelBoard: [] }))}
          />
        ) : activeTab === 'weaknesses' ? (
          <WeaknessTab
            db={db}
            level={level}
            state={state}
            onTrainProblems={(symbols) => {
              // Ensure level accommodates selected problem symbols (e.g. cations require level 3)
              const hasCation = symbols.some((s) => s.includes('⁺'));
              const hasDBlock = symbols.some((s) => {
                const el = db.elements.find((e) => e.symbol === s);
                return el && el.level > 1;
              });
              const targetLevel: DifficultyLevel = hasCation
                ? 3
                : hasDBlock && level < 2
                  ? 2
                  : level;
              setActiveSession({
                level: targetLevel,
                practiceMode: 'mixed',
                gameMode: 'free',
                focus: 'all',
                onlySymbols: symbols,
              });
            }}
            onResetWeaknesses={() => {
              haptics.tap();
              setState((prev) => ({
                ...prev,
                elementStats: {},
                ruleErrors: createDefaultState().ruleErrors,
              }));
            }}
          />
        ) : (
          <RanksTab state={state} />
        )}
      </main>

      {/* FIXED BOTTOM NAVIGATION BAR (shown on the 4 main tabs; replaced by Action Bar during active exercise) */}
      {!activeSession && (
        <nav
          aria-label="Hauptnavigation"
          className="fixed bottom-0 left-0 right-0 z-50 bg-white/95 dark:bg-[#131c31]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pt-1.5 bottom-bar-safe"
        >
          <div className="max-w-lg lg:max-w-4xl mx-auto grid grid-cols-4 px-2">
            {(
              [
                { id: 'practice', label: 'Üben', icon: BookMarked },
                { id: 'duel', label: 'Duell', icon: Swords },
                { id: 'weaknesses', label: 'Schwächen', icon: AlertTriangle, count: problemCount },
                { id: 'ranks', label: 'Ränge', icon: Award },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    setActiveTab(tab.id);
                  }}
                  className={`no-select min-h-[46px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors relative ${
                    active
                      ? 'text-[#4f46e5] dark:text-indigo-400 font-bold'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium'
                  }`}
                >
                  <div className="relative">
                    <Icon className="w-5 h-5" />
                    {'count' in tab && tab.count > 0 && (
                      <span className="absolute -top-1 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#d97706] text-white text-[9px] font-mono font-bold flex items-center justify-center">
                        {tab.count > 9 ? '9+' : tab.count}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] leading-none whitespace-nowrap">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Teacher Preset & QR Code Modal */}
      <TeacherPresetModal
        open={presetModalOpen}
        initialLevel={level}
        initialMode={practiceMode}
        initialFocus={focus}
        onApplyPreset={handleApplyPreset}
        onClose={() => setPresetModalOpen(false)}
      />
    </div>
  );
}
