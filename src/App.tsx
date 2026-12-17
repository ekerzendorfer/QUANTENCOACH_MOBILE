/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import {
  Atom,
  Award,
  Moon,
  Settings,
  Sun,
  Swords,
  Target,
} from 'lucide-react';
import { PracticeHome } from './components/PracticeHome';
import { ExerciseSession } from './components/ExerciseSession';
import { DuelTab } from './components/DuelTab';
import { WeaknessTab } from './components/WeaknessTab';
import { RanksTab } from './components/RanksTab';
import { TeacherPresetModal } from './components/TeacherPresetModal';
import {
  addDuelLeaderboardEntry,
  addHighscore,
  loadQuantumState,
  recordQuantumAttempt,
  recordSpickzettelUsage,
  saveQuantumState,
} from './engine/quantumStorage';
import { parseDuelSeed } from './engine/prng';
import { usePWAInstall } from './hooks/usePWAInstall';
import { hapticTap } from './utils/haptics';
import type {
  ElementsDatabase,
  FocusFilter,
  GameMode,
  LevelId,
  NavTab,
  PersistedQuantumState,
  PracticeMode,
  QuantumErrorCategory,
  TeacherPreset,
} from './types/quantum';

interface ActiveSessionConfig {
  level: LevelId;
  practiceMode: PracticeMode;
  gameMode: GameMode | 'duel';
  focus: FocusFilter;
  duelSeed?: string;
  onlyItemIds?: string[];
}

function readUrlPreset(): {
  level?: LevelId;
  mode?: PracticeMode;
  focus?: FocusFilter;
  seed?: string;
} {
  if (typeof window === 'undefined') return {};
  const params = new URLSearchParams(window.location.search);
  const rawLevel = Number(params.get('level'));
  const level: LevelId | undefined =
    rawLevel === 1 || rawLevel === 2 || rawLevel === 3 ? rawLevel : undefined;

  const rawMode = params.get('mode');
  const validModes: PracticeMode[] = ['build', 'bridge', 'code', 'mixed'];
  const mode = validModes.includes(rawMode as PracticeMode)
    ? (rawMode as PracticeMode)
    : undefined;

  const rawFocus = params.get('focus');
  const validFocus: FocusFilter[] = [
    'all',
    'main_groups',
    'd_block',
    'period5',
    'exceptions',
    'cations',
  ];
  const focus = validFocus.includes(rawFocus as FocusFilter)
    ? (rawFocus as FocusFilter)
    : undefined;

  const rawSeed = params.get('seed');
  const seed = rawSeed ? parseDuelSeed(rawSeed).normalized : undefined;

  return { level, mode, focus, seed };
}

export default function App() {
  const [db, setDb] = useState<ElementsDatabase | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [state, setState] = useState<PersistedQuantumState>(() => loadQuantumState());

  const urlPreset = useMemo(() => readUrlPreset(), []);

  const [tab, setTab] = useState<NavTab>(() => (urlPreset.seed ? 'duel' : 'practice'));
  const [level, setLevel] = useState<LevelId>(() => urlPreset.level ?? 2);
  const [practiceMode, setPracticeMode] = useState<PracticeMode>(
    () => urlPreset.mode ?? 'build'
  );
  const [gameMode, setGameMode] = useState<GameMode>('free');
  const [focus, setFocus] = useState<FocusFilter>(() => urlPreset.focus ?? 'all');
  const [activeSession, setActiveSession] = useState<ActiveSessionConfig | null>(null);
  const [presetModalOpen, setPresetModalOpen] = useState(false);

  const { isInstallable: canInstall, isInstalled, install: promptInstall } = usePWAInstall();

  useEffect(() => {
    saveQuantumState(state);
    const root = document.documentElement;
    if (state.darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [state]);

  // Strictly relative fetch for GitHub Pages & offline PWA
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
      .catch((err) => {
        if (mounted) {
          setLoadError(
            `Element-Datenbank (./elements_db.json) konnte nicht geladen werden: ${String(err)}`
          );
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  const handleRecordAttempt = (opts: {
    itemId: string;
    label: string;
    isCorrect: boolean;
    xpGain: number;
    combo: number;
    errorCategory?: QuantumErrorCategory;
    usedHint?: boolean;
  }) => {
    setState((prev) => recordQuantumAttempt(prev, opts));
  };

  const handleUseSpickzettel = (itemId: string, label: string) => {
    setState((prev) => recordSpickzettelUsage(prev, itemId, label));
  };

  const handleSessionFinish = (summary: {
    score: number;
    solved: number;
    correct: number;
    accuracy: number;
    timeSec: number;
    seed?: string;
  }) => {
    if (!activeSession || summary.solved === 0) return;
    setState((prev) =>
      addHighscore(prev, {
        level: activeSession.level,
        practiceMode: activeSession.practiceMode,
        gameMode: activeSession.gameMode,
        score: summary.score,
        accuracy: summary.accuracy,
        solved: summary.solved,
        seed: summary.seed,
      })
    );
  };

  const handleApplyTeacherPreset = (preset: TeacherPreset) => {
    setLevel(preset.level);
    setPracticeMode(preset.practiceMode);
    setFocus(preset.focus);
    setActiveSession(null);
    setTab('practice');
  };

  return (
    <div className="h-dvh w-full flex flex-col overflow-hidden bg-slate-50 dark:bg-[#0b1120] text-slate-900 dark:text-slate-100">
      {/* Compact Fixed Header */}
      <header className="shrink-0 h-12 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 z-30">
        <div className="max-w-lg mx-auto h-full px-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <Atom className="w-4 h-4 stroke-[2.3]" />
            </div>
            <div className="flex items-baseline gap-1.5 min-w-0">
              <h1 className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
                QUANTEN-COACH
              </h1>
              <span className="text-[10px] font-mono font-semibold text-slate-400 dark:text-slate-500">
                v1.2
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Dark Mode umschalten"
              onClick={() => {
                hapticTap();
                setState((prev) => ({ ...prev, darkMode: !prev.darkMode }));
              }}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {state.darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              aria-label="Lehrkraft-Preset & QR-Code öffnen"
              onClick={() => {
                hapticTap();
                setPresetModalOpen(true);
              }}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      {loadError ? (
        <div className="flex-1 flex items-center justify-center p-6 text-center">
          <div className="max-w-sm rounded-2xl border border-rose-200 dark:border-rose-900 bg-white dark:bg-slate-900 p-5 space-y-2">
            <p className="text-sm font-extrabold text-rose-600 dark:text-rose-400">
              Ladefehler
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300">{loadError}</p>
          </div>
        </div>
      ) : !db ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-xs font-bold text-slate-400">Element-Datenbank wird geladen …</div>
        </div>
      ) : activeSession ? (
        <ExerciseSession
          db={db}
          state={state}
          level={activeSession.level}
          practiceMode={activeSession.practiceMode}
          gameMode={activeSession.gameMode}
          focus={activeSession.focus}
          duelSeed={activeSession.duelSeed}
          onlyItemIds={activeSession.onlyItemIds}
          onRecordAttempt={handleRecordAttempt}
          onUseSpickzettel={handleUseSpickzettel}
          onSessionFinish={handleSessionFinish}
          onSaveDuelScore={(entry) =>
            setState((prev) => addDuelLeaderboardEntry(prev, entry))
          }
          onExit={() => setActiveSession(null)}
        />
      ) : (
        <>
          {tab === 'practice' && (
            <PracticeHome
              level={level}
              practiceMode={practiceMode}
              gameMode={gameMode}
              focus={focus}
              onSelectLevel={setLevel}
              onSelectPracticeMode={setPracticeMode}
              onSelectGameMode={setGameMode}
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
          )}

          {tab === 'duel' && (
            <DuelTab
              defaultLevel={level}
              initialSeed={urlPreset.seed}
              leaderboard={state.duelLeaderboard}
              onStartDuel={(duelLevel, seed) =>
                setActiveSession({
                  level: duelLevel,
                  practiceMode: 'mixed',
                  gameMode: 'duel',
                  focus: 'all',
                  duelSeed: seed,
                })
              }
              onClearLeaderboard={() =>
                setState((prev) => ({ ...prev, duelLeaderboard: [] }))
              }
            />
          )}

          {tab === 'weakness' && (
            <WeaknessTab
              db={db}
              state={state}
              selectedLevel={level}
              onTrainWeaknesses={(itemIds) =>
                setActiveSession({
                  level,
                  practiceMode: 'mixed',
                  gameMode: 'free',
                  focus: 'all',
                  onlyItemIds: itemIds,
                })
              }
            />
          )}

          {tab === 'ranks' && <RanksTab state={state} />}

          {/* Fixed Bottom 4-Tab Navigation */}
          <nav
            aria-label="Hauptnavigation"
            className="fixed bottom-0 left-0 right-0 z-50 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md no-select"
            style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
          >
            <div className="max-w-lg mx-auto grid grid-cols-4 pt-1.5 px-2">
              {(
                [
                  { id: 'practice', label: 'Üben', icon: Atom },
                  { id: 'duel', label: 'Duell', icon: Swords },
                  { id: 'weakness', label: 'Schwächen', icon: Target },
                  { id: 'ranks', label: 'Ränge', icon: Award },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const active = tab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      hapticTap();
                      setTab(id);
                    }}
                    className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition cursor-pointer ${
                      active
                        ? 'text-indigo-600 dark:text-indigo-400'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    <Icon className={`w-5 h-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
                    <span className="text-[10px] font-bold">{label}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        </>
      )}

      <TeacherPresetModal
        open={presetModalOpen}
        currentPreset={{ level, practiceMode, focus }}
        canInstallPWA={canInstall}
        isInstalledPWA={isInstalled}
        onInstallPWA={promptInstall}
        onApplyPreset={handleApplyTeacherPreset}
        onClose={() => setPresetModalOpen(false)}
      />
    </div>
  );
}
