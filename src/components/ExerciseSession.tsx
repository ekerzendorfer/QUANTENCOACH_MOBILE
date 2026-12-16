import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Copy,
  Flame,
  Heart,
  Share2,
  Timer,
  Trophy,
} from 'lucide-react';
import { SeededRNG } from '../engine/prng';
import {
  formatTargetConfig,
  romanMainGroup,
  validateBohrShells,
  validateOrbitals,
  validateQuantumNumbers,
  validateValenceChoice,
} from '../engine/quantumEngine';
import { formatGameModeLabel, formatLevelShort, formatModeLabel } from '../engine/storage';
import { generateDuelTasks, generateSingleTask } from '../engine/taskGenerator';
import {
  DiagnosticResult,
  DifficultyLevel,
  ElementStat,
  ElementsDatabase,
  FocusFilter,
  GameMode,
  GeneratedTask,
  PracticeMode,
  QuantumNumbers,
  RuleCategory,
  SubshellState,
} from '../types/chemistry';
import { haptics } from '../utils/haptics';
import { BohrShellModel } from './BohrShellModel';
import { getBlockAccent, MiniPSE } from './MiniPSE';
import { OrbitalBoxes } from './OrbitalBoxes';
import { OrbitalShapeSVG } from './OrbitalShapeSVG';
import { SwipeCard } from './SwipeCard';

export interface SessionSummary {
  gameMode: GameMode;
  level: DifficultyLevel;
  practiceMode: PracticeMode;
  score: number;
  correct: number;
  total: number;
  bestCombo: number;
  timeSec: number;
  duelSeed?: string;
}

interface ExerciseSessionProps {
  db: ElementsDatabase;
  level: DifficultyLevel;
  practiceMode: PracticeMode;
  gameMode: GameMode;
  focus: FocusFilter;
  onlySymbols?: string[];
  duelSeed?: string;
  elementStats: Record<string, ElementStat>;
  onRecordAttempt: (
    symbol: string,
    correct: boolean,
    category: RuleCategory | undefined,
    xpGain: number,
    streak: number
  ) => void;
  onFlagElement: (symbol: string) => void;
  onFinishSession: (summary: SessionSummary) => void;
  onSaveDuelScore?: (playerName: string, summary: SessionSummary) => void;
  onExit: () => void;
}

const DUEL_COUNT = 15;
const SPRINT_SECONDS = 90;

export const ExerciseSession: React.FC<ExerciseSessionProps> = ({
  db,
  level,
  practiceMode,
  gameMode,
  focus,
  onlySymbols,
  duelSeed,
  elementStats,
  onRecordAttempt,
  onFlagElement,
  onFinishSession,
  onSaveDuelScore,
  onExit,
}) => {
  // RNG for non-duel sessions
  const rngRef = useRef<SeededRNG>(new SeededRNG(`${Date.now()}-${Math.random()}`));
  const recentSymbolsRef = useRef<string[]>([]);
  const startTimeRef = useRef<number>(Date.now());

  // Pre-generated 15 tasks if Klassen-Duell
  const duelTasks = useMemo(() => {
    if (gameMode === 'duel' && duelSeed) {
      return generateDuelTasks(db, duelSeed, level, DUEL_COUNT);
    }
    return null;
  }, [db, duelSeed, gameMode, level]);

  const makeTask = (idx: number): GeneratedTask => {
    if (duelTasks) return duelTasks[idx];
    const t = generateSingleTask(
      db,
      { level, practiceMode, focus, onlySymbols, elementStats },
      rngRef.current,
      idx,
      recentSymbolsRef.current
    );
    recentSymbolsRef.current = [...recentSymbolsRef.current.slice(-5), t.element.symbol];
    return t;
  };

  const [taskIndex, setTaskIndex] = useState(0);
  const [task, setTask] = useState<GeneratedTask>(() => makeTask(0));

  // Interactive task states
  const [userShells, setUserShells] = useState<number[]>([0, 0, 0, 0]);
  const [userSubshells, setUserSubshells] = useState<SubshellState[]>(
    () => task.templateSubshells ?? []
  );
  const [level1FollowUp, setLevel1FollowUp] = useState(false);
  const [selectedCharge, setSelectedCharge] = useState<string | null>(null);
  const [selectedElementSym, setSelectedElementSym] = useState<string | null>(null);

  // Quantum Codebreaker state (Level 3)
  const [qN, setQN] = useState<number>(task.targetElectron?.quantum.n ?? 2);
  const [qL, setQL] = useState<number>(0);
  const [qMl, setQMl] = useState<number>(0);
  const [qMs, setQMs] = useState<'+½' | '−½'>('+½');

  // Feedback, Spickzettel & Game state
  const [feedback, setFeedback] = useState<DiagnosticResult | null>(null);
  const [solvedCurrent, setSolvedCurrent] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  const [showHintFlagToast, setShowHintFlagToast] = useState(false);

  // Game metrics
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [attemptedCount, setAttemptedCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [lives, setLives] = useState(3);
  const [secondsLeft, setSecondsLeft] = useState(SPRINT_SECONDS);
  const [sessionDone, setSessionDone] = useState(false);
  const [duelName, setDuelName] = useState('');
  const [duelSaved, setDuelSaved] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const elementLongPressRef = useRef<number | null>(null);

  // Combo multiplier for 90s Sprint (x1 to x4)
  const comboMultiplier = useMemo(() => {
    if (streak >= 9) return 4;
    if (streak >= 5) return 3;
    if (streak >= 2) return 2;
    return 1;
  }, [streak]);

  // Reset per-task interactive state when task changes
  useEffect(() => {
    setUserShells([0, 0, 0, 0]);
    setUserSubshells(
      task.templateSubshells
        ? task.templateSubshells.map((s) => ({
            ...s,
            boxes: s.boxes.map((b) => ({ ...b, spins: [] })),
          }))
        : []
    );
    setLevel1FollowUp(false);
    setSelectedCharge(null);
    setSelectedElementSym(null);
    setQN(task.element.period);
    setQL(0);
    setQMl(0);
    setQMs('+½');
    setFeedback(null);
    setSolvedCurrent(false);
    setHintOpen(false);
    setShowHintFlagToast(false);
  }, [task]);

  // Sprint countdown timer
  useEffect(() => {
    if (gameMode !== 'sprint' || sessionDone) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          setSessionDone(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [gameMode, sessionDone]);

  // Notify parent when session completes (sprint, survival, or duel)
  const finishedReportedRef = useRef(false);
  useEffect(() => {
    if (sessionDone && !finishedReportedRef.current) {
      finishedReportedRef.current = true;
      const elapsed = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
      onFinishSession({
        gameMode,
        level,
        practiceMode,
        score,
        correct: correctCount,
        total: attemptedCount,
        bestCombo: bestStreak,
        timeSec: elapsed,
        duelSeed,
      });
    }
  }, [
    sessionDone,
    gameMode,
    level,
    practiceMode,
    score,
    correctCount,
    attemptedCount,
    bestStreak,
    duelSeed,
    onFinishSession,
  ]);

  const activeSymbolKey = task.cation ? task.cation.symbol : task.element.symbol;

  const openSpickzettel = () => {
    haptics.warning();
    setHintOpen(true);
    setShowHintFlagToast(true);
    onFlagElement(activeSymbolKey);
  };

  const applyOutcome = (res: DiagnosticResult, finalizeTask: boolean) => {
    setFeedback(res);

    if (res.ok) {
      haptics.success();
      if (finalizeTask) {
        const nextStreak = streak + 1;
        const points = (gameMode === 'sprint' ? 10 * comboMultiplier : 15) + (level - 1) * 5;
        setStreak(nextStreak);
        setBestStreak((b) => Math.max(b, nextStreak));
        setScore((s) => s + points);
        setCorrectCount((c) => c + 1);
        setAttemptedCount((a) => a + 1);
        setSolvedCurrent(true);
        onRecordAttempt(activeSymbolKey, true, undefined, points, nextStreak);
      }
    } else {
      haptics.error();
      setStreak(0);
      setAttemptedCount((a) => a + 1);
      onRecordAttempt(activeSymbolKey, false, res.category, 0, 0);

      if (gameMode === 'survival') {
        const nextLives = lives - 1;
        setLives(nextLives);
        if (nextLives <= 0) {
          setSolvedCurrent(true);
          window.setTimeout(() => setSessionDone(true), 950);
          return;
        }
      }

      // In Duel or Swipe mode, every task has one shot to keep fairness
      if (gameMode === 'duel' || task.kind === 'swipe_debug') {
        setSolvedCurrent(true);
      }
    }
  };

  const handleCheck = () => {
    if (solvedCurrent) {
      handleNext();
      return;
    }

    // 1. LEVEL 1 AUFBAU (Shells -> then 1-Tap Valence Follow-Up)
    if (task.kind === 'aufbau_shells') {
      if (!level1FollowUp) {
        const res = validateBohrShells(task.element, userShells);
        if (res.ok) {
          haptics.success();
          setFeedback({
            ok: true,
            title: 'Schalen korrekt!',
            message: 'Jetzt noch 1 Tap: Welche typische Ionenladung / Wertigkeit hat dieses Element?',
          });
          setLevel1FollowUp(true);
        } else {
          applyOutcome(res, false);
        }
        return;
      }

      if (!selectedCharge) {
        setFeedback({
          ok: false,
          category: 'valence',
          title: 'Bitte Wertigkeit wählen',
          message: 'Tippe unten eine typische Ionenladung / Wertigkeit an.',
        });
        return;
      }
      const valRes = validateValenceChoice(task.element, selectedCharge);
      applyOutcome(valRes, true);
      return;
    }

    // 2. LEVEL 2 & 3 AUFBAU (Valence Orbital Boxes)
    if (task.kind === 'aufbau_orbitals') {
      const res = validateOrbitals(task.element, userSubshells, task.cation);
      applyOutcome(res, true);
      return;
    }

    // 3. PSE- & WERTIGKEITS-BRÜCKE (Element in Mini-PSE + Valence Choice)
    if (task.kind === 'pse_bridge_shells' || task.kind === 'pse_bridge_orbitals') {
      if (!selectedElementSym || !selectedCharge) {
        setFeedback({
          ok: false,
          category: 'pse_position',
          title: 'Beide Angaben auswählen',
          message: 'Tippe zuerst das passende Element im Mini-PSE (oder Chip) UND seine typische Wertigkeit an.',
        });
        return;
      }

      if (selectedElementSym !== task.element.symbol) {
        const pickedEl = db.elements.find((e) => e.symbol === selectedElementSym);
        const targetPos = task.element.mainGroup
          ? `${task.element.period}. Periode, ${romanMainGroup(task.element.mainGroup)}. Hauptgruppe`
          : `4. Periode, Gruppe ${task.element.iupacGroup} (d-Block)`;
        applyOutcome(
          {
            ok: false,
            category: 'pse_position',
            title: 'Element im PSE verfehlt',
            message: `Du hast ${pickedEl ? `${pickedEl.name} (${pickedEl.symbol})` : selectedElementSym} gewählt. Gesucht war ${task.element.name} (${task.element.symbol}): ${targetPos}.`,
          },
          true
        );
        return;
      }

      const valRes = validateValenceChoice(task.element, selectedCharge);
      if (!valRes.ok) {
        applyOutcome(valRes, true);
        return;
      }

      applyOutcome(
        {
          ok: true,
          title: `Volltreffer: ${task.element.name} (${task.element.symbol})!`,
          message: task.element.valenceInfo,
        },
        true
      );
      return;
    }

    // 4. LEVEL 3 QUANTUM CODEBREAKER
    if (task.kind === 'quantum_code' && task.targetElectron) {
      const selected: QuantumNumbers = { n: qN, l: qL, ml: qMl, ms: qMs };
      const res = validateQuantumNumbers(selected, task.targetElectron);
      applyOutcome(res, true);
    }
  };

  const handleSwipeDecide = (userSaysCorrect: boolean, chosenViolation?: RuleCategory) => {
    if (!task.swipe || solvedCurrent) return;
    const sw = task.swipe;

    if (sw.isCorrect && userSaysCorrect) {
      applyOutcome({ ok: true, title: 'Richtig erkannt!', message: sw.explanation }, true);
      return;
    }
    if (sw.isCorrect && !userSaysCorrect) {
      applyOutcome(
        {
          ok: false,
          category: 'pse_position',
          title: 'Das war tatsächlich korrekt!',
          message: sw.explanation,
        },
        true
      );
      return;
    }
    if (!sw.isCorrect && userSaysCorrect) {
      applyOutcome(
        {
          ok: false,
          category: sw.violationCategory,
          title: 'Fehler übersehen!',
          message: sw.explanation,
        },
        true
      );
      return;
    }
    // User spotted it was false AND chose violation
    if (chosenViolation === sw.violationCategory) {
      applyOutcome(
        {
          ok: true,
          title: 'Fehler & Regel exakt benannt!',
          message: sw.explanation,
        },
        true
      );
    } else {
      applyOutcome(
        {
          ok: false,
          category: sw.violationCategory,
          title: 'Fast! Anderer Regelverstoß',
          message: `Die Darstellung war falsch, aber wegen „${sw.violationLabel}“. ${sw.explanation}`,
        },
        true
      );
    }
  };

  const handleNext = () => {
    haptics.tap();
    const nextIdx = taskIndex + 1;
    if (gameMode === 'duel' && nextIdx >= DUEL_COUNT) {
      setSessionDone(true);
      return;
    }
    setTaskIndex(nextIdx);
    setTask(makeTask(nextIdx));
  };

  // === SESSION SUMMARY VIEW (Sprint / Survival / Klassen-Duell) ===
  if (sessionDone) {
    const elapsed = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
    const accuracy = attemptedCount > 0 ? Math.round((correctCount / attemptedCount) * 100) : 0;
    const shareText =
      gameMode === 'duel' && duelSeed
        ? `QUANTEN-COACH Klassen-Duell (${duelSeed}) · ${score} Pkt · ${correctCount}/${DUEL_COUNT} richtig (${elapsed}s)`
        : `QUANTEN-COACH ${formatGameModeLabel(gameMode)} (${formatLevelShort(level)}) · ${score} Pkt · ${accuracy}% Trefferquote`;

    const handleCopyShare = async () => {
      haptics.tap();
      try {
        if (navigator.share) {
          await navigator.share({ title: 'QUANTEN-COACH Ergebnis', text: shareText });
          return;
        }
      } catch {
        // fall through to clipboard
      }
      try {
        await navigator.clipboard.writeText(shareText);
        setCopiedShare(true);
        window.setTimeout(() => setCopiedShare(false), 2000);
      } catch {
        // ignore
      }
    };

    const summaryObj: SessionSummary = {
      gameMode,
      level,
      practiceMode,
      score,
      correct: correctCount,
      total: attemptedCount,
      bestCombo: bestStreak,
      timeSec: elapsed,
      duelSeed,
    };

    return (
      <div className="w-full max-w-lg mx-auto px-4 pt-3 pb-28 flex flex-col gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131c31] p-5 text-center">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-[#4f46e5] dark:text-indigo-400 flex items-center justify-center mb-2.5">
            <Trophy className="w-6 h-6" />
          </div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {gameMode === 'duel' ? `Klassen-Duell · Seed ${duelSeed}` : `${formatGameModeLabel(gameMode)} · ${formatLevelShort(level)}`}
          </p>
          <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5 tabular-nums">
            {score} Punkte
          </h2>

          <div className="grid grid-cols-3 gap-2 mt-4">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 p-2.5">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Richtig</div>
              <div className="text-base font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                {correctCount}/{gameMode === 'duel' ? DUEL_COUNT : attemptedCount}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 p-2.5">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Quote</div>
              <div className="text-base font-mono font-bold tabular-nums text-[#0d9488] dark:text-teal-400">
                {accuracy}%
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 p-2.5">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Zeit</div>
              <div className="text-base font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                {elapsed}s
              </div>
            </div>
          </div>

          {gameMode === 'duel' && onSaveDuelScore && !duelSaved && (
            <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex gap-2">
              <input
                type="text"
                maxLength={20}
                value={duelName}
                onChange={(e) => setDuelName(e.target.value)}
                placeholder="Dein Name / Kürzel"
                className="flex-1 min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#4f46e5]"
              />
              <button
                type="button"
                onClick={() => {
                  const trimmed = duelName.trim() || 'Anonym';
                  haptics.success();
                  onSaveDuelScore(trimmed, summaryObj);
                  setDuelSaved(true);
                }}
                className="px-4 rounded-xl bg-[#4f46e5] text-white text-sm font-semibold active:scale-95 transition-transform whitespace-nowrap"
              >
                Eintragen
              </button>
            </div>
          )}

          {duelSaved && (
            <p className="mt-3 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              In die lokale Klassen-Tabelle eingetragen!
            </p>
          )}

          <button
            type="button"
            onClick={handleCopyShare}
            className="mt-3 w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 text-slate-700 dark:text-slate-200 text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
          >
            {copiedShare ? <Copy className="w-4 h-4 text-emerald-500" /> : <Share2 className="w-4 h-4" />}
            {copiedShare ? 'Ergebnis kopiert!' : 'Ergebnis teilen / kopieren'}
          </button>
        </div>

        {/* Fixed bottom bar for summary */}
        <div className="fixed bottom-0 left-0 right-0 z-50 bg-white/95 dark:bg-[#0b1120]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-4 pt-2.5 bottom-bar-safe">
          <div className="max-w-lg mx-auto">
            <button
              type="button"
              onClick={onExit}
              className="w-full min-h-[48px] rounded-xl bg-[#4f46e5] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-transform"
            >
              Zurück zur Übersicht
            </button>
          </div>
        </div>
      </div>
    );
  }

  // === ACTIVE EXERCISE VIEW ===
  const accent = getBlockAccent(task.element.block);
  const isSwipeTask = task.kind === 'swipe_debug';
  const showMiniPSE =
    task.kind === 'aufbau_shells' ||
    task.kind === 'aufbau_orbitals' ||
    task.kind === 'pse_bridge_shells' ||
    task.kind === 'pse_bridge_orbitals' ||
    (task.kind === 'swipe_debug' &&
      (level <= 2 || task.swipe?.kind === 'orbitals'));

  const pseSelectMode = task.kind === 'pse_bridge_shells' || task.kind === 'pse_bridge_orbitals';

  // Build available ml values for Quantum Codebreaker based on chosen l
  const mlOptions = [-2, -1, 0, 1, 2];

  const primaryButtonLabel = solvedCurrent
    ? gameMode === 'duel' && taskIndex + 1 >= DUEL_COUNT
      ? 'Duell auswerten'
      : 'Nächste Aufgabe'
    : task.kind === 'aufbau_shells' && level1FollowUp
      ? 'Wertigkeit prüfen'
      : 'Prüfen';

  return (
    <div className="w-full max-w-lg lg:max-w-4xl mx-auto px-3 pt-2 pb-24 flex flex-col gap-2">
      {/* Compact Session Status Strip */}
      <div className="flex items-center justify-between gap-2 text-xs">
        <button
          type="button"
          onClick={() => {
            haptics.tap();
            onExit();
          }}
          className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium py-1 pr-2 whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Beenden
        </button>

        <div className="flex items-center gap-2.5 font-mono tabular-nums text-slate-600 dark:text-slate-300">
          {gameMode === 'duel' && (
            <span className="font-semibold text-[#4f46e5] dark:text-indigo-400">
              {duelSeed} · {taskIndex + 1}/{DUEL_COUNT}
            </span>
          )}
          {gameMode === 'sprint' && (
            <>
              <span className={`inline-flex items-center gap-1 font-bold ${secondsLeft <= 15 ? 'text-rose-600' : ''}`}>
                <Timer className="w-3.5 h-3.5" />
                {secondsLeft}s
              </span>
              <span className="inline-flex items-center gap-0.5 font-bold text-[#d97706] dark:text-amber-400">
                <Flame className="w-3.5 h-3.5" />
                ×{comboMultiplier}
              </span>
            </>
          )}
          {gameMode === 'survival' && (
            <span className="inline-flex items-center gap-0.5">
              {[0, 1, 2].map((i) => (
                <Heart
                  key={i}
                  className={`w-3.5 h-3.5 ${
                    i < lives ? 'fill-rose-500 text-rose-500' : 'text-slate-300 dark:text-slate-700'
                  }`}
                />
              ))}
            </span>
          )}
          {gameMode === 'free' && (
            <span className="text-slate-500 dark:text-slate-400">
              {formatModeLabel(practiceMode)}
            </span>
          )}
          <span className="font-bold text-slate-900 dark:text-white">{score} Pkt</span>
        </div>
      </div>

      {/* Responsive Desktop Split / Mobile Vertical Compact Stack */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-start">
        {/* Left / Top Zone: Task Prompt + Contextual Mini-PSE */}
        <div className="lg:col-span-5 flex flex-col gap-2">
          {/* Prompt Header Card (supports 500ms Long-Press for Spickzettel!) */}
          <div
            onPointerDown={() => {
              elementLongPressRef.current = window.setTimeout(() => {
                openSpickzettel();
              }, 500);
            }}
            onPointerUp={() => {
              if (elementLongPressRef.current) clearTimeout(elementLongPressRef.current);
            }}
            onPointerLeave={() => {
              if (elementLongPressRef.current) clearTimeout(elementLongPressRef.current);
            }}
            className="no-select rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131c31] px-3 py-2 flex items-center justify-between gap-2"
          >
            {pseSelectMode ? (
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  PSE- &amp; Wertigkeits-Brücke
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                  Welches Element &amp; welche Wertigkeit?
                </div>
              </div>
            ) : task.kind === 'quantum_code' ? (
              <div className="flex items-center justify-between w-full gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Quantenzahlen-Codeknacker · {task.element.name} ({task.element.symbol})
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                    Bestimme (n, l, mₗ, mₛ) für das blinkende e⁻
                  </div>
                </div>
                {task.targetElectron && (
                  <OrbitalShapeSVG
                    block={task.targetElectron.quantum.l === 0 ? 's' : task.targetElectron.quantum.l === 1 ? 'p' : 'd'}
                    size={42}
                  />
                )}
              </div>
            ) : isSwipeTask ? (
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Fehlersuche · Wischen oder tippen
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                  {task.swipe?.kind === 'quantum_set'
                    ? 'Quantenzahlen-Satz prüfen'
                    : `${task.element.name} (${task.element.symbol}) · Z = ${task.element.z}`}
                </div>
              </div>
            ) : (
              /* Aufbau & Besetzen Header */
              <div className="flex items-center justify-between w-full gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl ${accent.bg} text-white flex flex-col items-center justify-center shrink-0 leading-none`}
                  >
                    <span className="text-[9px] font-mono opacity-80">{task.element.z}</span>
                    <span className="text-base font-extrabold">
                      {task.cation ? task.cation.symbol : task.element.symbol}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {task.cation ? task.cation.name : task.element.name}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {task.cation
                        ? `Übergangsmetall-Kation · ${task.cation.charge} e⁻ abgegeben`
                        : task.element.mainGroup
                          ? `${task.element.period}. Periode · ${romanMainGroup(task.element.mainGroup)}. HG · ${task.element.block}-Block`
                          : `${task.element.period}. Periode · Gr. ${task.element.iupacGroup} · d-Block`}
                    </div>
                  </div>
                </div>

                {level === 3 && (
                  <OrbitalShapeSVG block={task.element.block} size={40} />
                )}
              </div>
            )}
          </div>

          {/* Contextual Mini-PSE */}
          {showMiniPSE && (
            <MiniPSE
              elements={db.elements}
              activeElement={task.element}
              level={level}
              mode={pseSelectMode ? 'select' : 'highlight'}
              selectedSymbol={selectedElementSym}
              revealedSymbol={solvedCurrent && pseSelectMode ? task.element.symbol : null}
              forceVariant={
                level >= 2 && task.element.block === 'd' ? 'dblock' : 'main'
              }
              onSelectElement={(el) => {
                if (!solvedCurrent) setSelectedElementSym(el.symbol);
              }}
            />
          )}

          {/* Collapsible Spickzettel / Merkhilfe */}
          {hintOpen && (
            <div className="rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/80 dark:bg-indigo-950/50 px-3 py-2 text-xs text-indigo-950 dark:text-indigo-100">
              <div className="flex items-center justify-between gap-2 mb-0.5">
                <span className="font-bold">Spickzettel · Merkhilfe</span>
                {showHintFlagToast && (
                  <span className="text-[10px] font-medium text-indigo-600 dark:text-indigo-300">
                    Zum Wiederholen markiert
                  </span>
                )}
              </div>
              <p className="leading-snug">{task.cation ? task.cation.hint : task.element.hint}</p>
            </div>
          )}

          {/* Diagnostic Feedback Banner (Inline, compact, never pushes fixed bottom button!) */}
          {feedback && (
            <div
              role="status"
              className={`rounded-xl border px-3 py-2 text-xs leading-snug ${
                feedback.ok
                  ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-950 dark:text-emerald-100'
                  : 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-rose-950 dark:text-rose-100'
              }`}
            >
              <div className="flex items-start gap-2">
                {feedback.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className="font-bold">{feedback.title}</div>
                  <p className="mt-0.5 opacity-90">{feedback.message}</p>
                  {feedback.valenceSummary && (
                    <p className="mt-1 pt-1 border-t border-emerald-200/70 dark:border-emerald-800/70 font-medium text-emerald-800 dark:text-emerald-200">
                      Wertigkeit: {feedback.valenceSummary}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right / Bottom Zone: Interactive Chemistry Workbench */}
        <div className="lg:col-span-7 flex flex-col gap-2">
          {/* MODE 1A: Level 1 Bohr Shells */}
          {task.kind === 'aufbau_shells' && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131c31] p-3">
              <BohrShellModel
                shells={userShells}
                symbol={task.element.symbol}
                readOnly={level1FollowUp || solvedCurrent}
                compact={level1FollowUp}
                onChange={setUserShells}
              />

              {/* 1-Tap Valence Follow-Up Question in Level 1 */}
              {level1FollowUp && (
                <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-2">
                    Abschlussfrage: Typische Ionenladung / Wertigkeit?
                  </p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {task.chargeChoices.map((ch) => (
                      <button
                        key={ch}
                        type="button"
                        disabled={solvedCurrent}
                        onClick={() => {
                          haptics.tap();
                          setSelectedCharge(ch);
                        }}
                        className={`min-h-[42px] rounded-xl border text-xs font-bold transition-all whitespace-nowrap ${
                          selectedCharge === ch
                            ? 'bg-[#4f46e5] border-[#4f46e5] text-white shadow-xs'
                            : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        {ch}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* MODE 1B: Level 2 & 3 Valence Orbital Boxes */}
          {task.kind === 'aufbau_orbitals' && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131c31] p-3">
              <OrbitalBoxes
                key={task.id}
                coreLabel={task.cation ? task.cation.coreLabel : task.element.coreLabel}
                subshells={userSubshells}
                readOnly={solvedCurrent}
                showMlLabels={level === 3}
                enableOrbitalPreview={level >= 2}
                onChange={setUserSubshells}
              />
              {solvedCurrent && (
                <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Soll-Konfiguration:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {formatTargetConfig(
                      task.cation ? task.cation.coreLabel : task.element.coreLabel,
                      task.cation ? task.cation.valenceOrbitals : task.element.valenceOrbitals
                    )}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* MODE 2: PSE- & Wertigkeits-Brücke */}
          {(task.kind === 'pse_bridge_shells' || task.kind === 'pse_bridge_orbitals') && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131c31] p-3 flex flex-col gap-2.5">
              {task.kind === 'pse_bridge_shells' ? (
                <BohrShellModel
                  shells={task.element.shells}
                  symbol={solvedCurrent ? task.element.symbol : '?'}
                  readOnly
                  compact
                />
              ) : (
                <OrbitalBoxes
                  coreLabel={task.element.coreLabel}
                  subshells={task.displaySubshells ?? []}
                  readOnly
                  showMlLabels={level === 3}
                />
              )}

              {/* Quick 4-element chip fallback + sync with Mini-PSE tap */}
              {task.elementChoices && (
                <div>
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                    1. Element im Mini-PSE oben antippen oder hier wählen:
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {task.elementChoices.map((el) => {
                      const isPicked = selectedElementSym === el.symbol;
                      return (
                        <button
                          key={el.symbol}
                          type="button"
                          disabled={solvedCurrent}
                          onClick={() => {
                            haptics.tap();
                            setSelectedElementSym(el.symbol);
                          }}
                          className={`min-h-[40px] rounded-xl border text-xs font-bold flex flex-col items-center justify-center leading-tight transition-all ${
                            isPicked
                              ? 'bg-[#0d9488] border-[#0d9488] text-white'
                              : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
                          }`}
                        >
                          <span>{el.symbol}</span>
                          <span className="text-[9px] font-normal opacity-80 truncate max-w-full px-1">
                            {el.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Charge / Valence selector */}
              <div>
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  2. Typische Ionenladung / Wertigkeit:
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {task.chargeChoices.map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      disabled={solvedCurrent}
                      onClick={() => {
                        haptics.tap();
                        setSelectedCharge(ch);
                      }}
                      className={`min-h-[40px] rounded-xl border text-xs font-bold transition-all whitespace-nowrap ${
                        selectedCharge === ch
                          ? 'bg-[#4f46e5] border-[#4f46e5] text-white'
                          : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {ch}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* MODE 3A: Swipe Fehlersuche */}
          {task.kind === 'swipe_debug' && task.swipe && (
            <SwipeCard
              key={task.id}
              element={task.element}
              swipe={task.swipe}
              level={level}
              disabled={solvedCurrent}
              onDecide={handleSwipeDecide}
            />
          )}

          {/* MODE 3B: Level 3 Quantenzahlen-Codeknacker */}
          {task.kind === 'quantum_code' && task.displaySubshells && task.targetElectron && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131c31] p-3 flex flex-col gap-2.5">
              <OrbitalBoxes
                coreLabel={task.element.coreLabel}
                subshells={task.displaySubshells}
                readOnly
                showMlLabels
                highlightElectron={task.targetElectron}
              />

              {/* 4 Large Touch Chip Rows: n, l, ml, ms */}
              <div className="flex flex-col gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
                {/* Row 1: n (1-4) */}
                <div className="grid grid-cols-[34px_repeat(4,minmax(0,1fr))] gap-1.5 items-center">
                  <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400">n</span>
                  {[1, 2, 3, 4].map((val) => (
                    <button
                      key={val}
                      type="button"
                      disabled={solvedCurrent}
                      onClick={() => {
                        haptics.tap();
                        setQN(val);
                      }}
                      className={`min-h-[38px] rounded-xl border font-mono text-sm font-bold transition-all ${
                        qN === val
                          ? 'bg-[#4f46e5] border-[#4f46e5] text-white'
                          : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {val}
                    </button>
                  ))}
                </div>

                {/* Row 2: l (0-2) */}
                <div className="grid grid-cols-[34px_repeat(3,minmax(0,1fr))] gap-1.5 items-center">
                  <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400">l</span>
                  {[
                    { v: 0, lbl: '0 (s)' },
                    { v: 1, lbl: '1 (p)' },
                    { v: 2, lbl: '2 (d)' },
                  ].map((opt) => (
                    <button
                      key={opt.v}
                      type="button"
                      disabled={solvedCurrent}
                      onClick={() => {
                        haptics.tap();
                        setQL(opt.v);
                      }}
                      className={`min-h-[38px] rounded-xl border font-mono text-xs font-bold transition-all whitespace-nowrap ${
                        qL === opt.v
                          ? opt.v === 0
                            ? 'bg-[#4f46e5] border-[#4f46e5] text-white'
                            : opt.v === 1
                              ? 'bg-[#0d9488] border-[#0d9488] text-white'
                              : 'bg-[#d97706] border-[#d97706] text-white'
                          : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {opt.lbl}
                    </button>
                  ))}
                </div>

                {/* Row 3: m_l (-2..+2) */}
                <div className="grid grid-cols-[34px_repeat(5,minmax(0,1fr))] gap-1 items-center">
                  <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400">mₗ</span>
                  {mlOptions.map((val) => (
                    <button
                      key={val}
                      type="button"
                      disabled={solvedCurrent}
                      onClick={() => {
                        haptics.tap();
                        setQMl(val);
                      }}
                      className={`min-h-[38px] rounded-xl border font-mono text-xs font-bold transition-all ${
                        qMl === val
                          ? 'bg-slate-900 dark:bg-slate-100 border-slate-900 dark:border-slate-100 text-white dark:text-slate-900'
                          : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {val > 0 ? `+${val}` : val}
                    </button>
                  ))}
                </div>

                {/* Row 4: m_s (+½ / −½) */}
                <div className="grid grid-cols-[34px_repeat(2,minmax(0,1fr))] gap-1.5 items-center">
                  <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400">mₛ</span>
                  {(['+½', '−½'] as const).map((val) => (
                    <button
                      key={val}
                      type="button"
                      disabled={solvedCurrent}
                      onClick={() => {
                        haptics.tap();
                        setQMs(val);
                      }}
                      className={`min-h-[38px] rounded-xl border font-mono text-sm font-bold transition-all ${
                        qMs === val
                          ? 'bg-[#4f46e5] border-[#4f46e5] text-white'
                          : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {val} ({val === '+½' ? '↑' : '↓'})
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* FIXED BOTTOM ACTION BAR (Never pushed off-screen by diagnostics!) */}
      <div className="fixed bottom-0 left-0 right-0 z-50 bg-white/95 dark:bg-[#0b1120]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-3 pt-2.5 bottom-bar-safe">
        <div className="max-w-lg lg:max-w-4xl mx-auto flex items-center gap-2">
          {/* Spickzettel Book Button */}
          <button
            type="button"
            onClick={openSpickzettel}
            aria-label="Spickzettel öffnen"
            title="Spickzettel / Merkhilfe"
            className={`min-w-[48px] min-h-[48px] rounded-xl border flex items-center justify-center transition-colors shrink-0 active:scale-95 ${
              hintOpen
                ? 'bg-indigo-100 dark:bg-indigo-950 border-indigo-400 text-[#4f46e5] dark:text-indigo-300'
                : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            <BookOpen className="w-5 h-5" />
          </button>

          {/* Primary Action Button */}
          {isSwipeTask && !solvedCurrent ? (
            <div className="flex-1 min-h-[48px] rounded-xl bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 text-xs font-semibold flex items-center justify-center px-3 text-center">
              Wische die Karte links/rechts oder tippe Falsch / Richtig
            </div>
          ) : (
            <button
              type="button"
              onClick={handleCheck}
              className={`flex-1 min-h-[48px] rounded-xl font-bold text-sm text-white flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all ${
                solvedCurrent
                  ? 'bg-[#0d9488] hover:bg-teal-700'
                  : 'bg-[#4f46e5] hover:bg-indigo-700'
              }`}
            >
              {primaryButtonLabel}
              {solvedCurrent && <ArrowRight className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
