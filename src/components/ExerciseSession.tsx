import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Copy,
  Flame,
  Heart,
  Share2,
  Timer,
  XCircle,
} from 'lucide-react';
import { MiniPSE } from './MiniPSE';
import { BohrShellModel } from './BohrShellModel';
import { OrbitalBoxes } from './OrbitalBoxes';
import { QuantumSwipeCard } from './QuantumSwipeCard';
import {
  buildIdealOrbitalBoxes,
  createEmptyOrbitalBoxes,
  mapSwipeReasonToErrorCategory,
  parseSubshell,
  SWIPE_REASON_LABELS,
  validateBohrShells,
  validateOrbitalBoxes,
  validateQuantumNumbers,
} from '../engine/quantumEngine';
import { generateDuelDeck, TaskScheduler } from '../engine/taskScheduler';
import { getRankForXp } from '../engine/quantumStorage';
import { hapticError, hapticSuccess, hapticTap } from '../utils/haptics';
import type {
  ElementsDatabase,
  FocusFilter,
  GameMode,
  LevelId,
  PersistedQuantumState,
  PracticeMode,
  QuantumErrorCategory,
  QuantumTask,
  SwipeErrorReason,
} from '../types/quantum';

export interface ExerciseSessionProps {
  db: ElementsDatabase;
  state: PersistedQuantumState;
  level: LevelId;
  practiceMode: PracticeMode;
  gameMode: GameMode | 'duel';
  focus?: FocusFilter;
  duelSeed?: string;
  onlyItemIds?: string[];
  onRecordAttempt: (opts: {
    itemId: string;
    label: string;
    isCorrect: boolean;
    xpGain: number;
    combo: number;
    errorCategory?: QuantumErrorCategory;
    usedHint?: boolean;
  }) => void;
  onUseSpickzettel: (itemId: string, label: string) => void;
  onSessionFinish: (summary: {
    score: number;
    solved: number;
    correct: number;
    accuracy: number;
    timeSec: number;
    seed?: string;
  }) => void;
  onSaveDuelScore?: (entry: {
    name: string;
    seed: string;
    level: LevelId;
    score: number;
    accuracy: number;
    timeSec: number;
  }) => void;
  onExit: () => void;
}

interface FeedbackState {
  ok: boolean;
  title: string;
  detail: string;
}

const MODE_LABELS: Record<PracticeMode, string> = {
  build: 'Aufbau & Besetzen',
  bridge: 'PSE → Valenz',
  code: 'Quanten-Code & Fehler',
  mixed: 'Misch-Modus',
};

export const ExerciseSession: React.FC<ExerciseSessionProps> = ({
  db,
  state,
  level,
  practiceMode,
  gameMode,
  focus = 'all',
  duelSeed,
  onlyItemIds,
  onRecordAttempt,
  onUseSpickzettel,
  onSessionFinish,
  onSaveDuelScore,
  onExit,
}) => {
  const isDuel = gameMode === 'duel';

  // Persistent session deck (no duplicates until full cycle completes!)
  const duelDeckRef = useRef<QuantumTask[] | null>(
    isDuel && duelSeed ? generateDuelDeck(db, level, duelSeed, focus) : null
  );
  const schedulerRef = useRef<TaskScheduler | null>(
    !isDuel
      ? new TaskScheduler({
          db,
          level,
          practiceMode,
          focus,
          weaknesses: state.weaknesses,
          onlyItemIds,
        })
      : null
  );

  const [stepIdx, setStepIdx] = useState(0);
  const [task, setTask] = useState<QuantumTask>(() => {
    if (duelDeckRef.current && duelDeckRef.current.length > 0) {
      return duelDeckRef.current[0];
    }
    return schedulerRef.current!.nextTask();
  });

  // Session counters
  const [score, setScore] = useState(0);
  const [solved, setSolved] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [combo, setCombo] = useState(0);
  const [lives, setLives] = useState(3);
  const [timeLeft, setTimeLeft] = useState(90);
  const [finished, setFinished] = useState(false);
  const startTimeRef = useRef(Date.now());
  const [elapsedSec, setElapsedSec] = useState(0);

  // Per-task state
  const [checked, setChecked] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [hintOpen, setHintOpen] = useState(false);
  const [usedHintThisTask, setUsedHintThisTask] = useState(false);

  // Build mode state (Bohr shells in L1, Orbital boxes in L2/L3)
  const [bohrShells, setBohrShells] = useState<number[]>(() =>
    Array(task.element.shells.length).fill(0)
  );
  const [orbitalBoxes, setOrbitalBoxes] = useState<Record<string, number[]>>(() =>
    createEmptyOrbitalBoxes(
      task.cation ? task.cation.valenceOrbitals : task.element.valenceOrbitals
    )
  );

  // Bridge mode state
  const [pickedValence, setPickedValence] = useState<number | null>(null);
  const [pickedCharge, setPickedCharge] = useState<string | null>(null);

  // Codeknacker state (n = 1..5!)
  const [pickN, setPickN] = useState<number | null>(null);
  const [pickL, setPickL] = useState<0 | 1 | 2 | null>(null);
  const [pickMl, setPickMl] = useState<number | null>(null);
  const [pickMs, setPickMs] = useState<'+1/2' | '-1/2' | null>(null);

  // Duel result state
  const [playerName, setPlayerName] = useState('');
  const [duelSaved, setDuelSaved] = useState(false);
  const [copiedResult, setCopiedResult] = useState(false);

  const initTaskUi = useCallback((nextTask: QuantumTask) => {
    setChecked(false);
    setFeedback(null);
    setHintOpen(false);
    setUsedHintThisTask(false);
    setBohrShells(Array(nextTask.element.shells.length).fill(0));
    setOrbitalBoxes(
      createEmptyOrbitalBoxes(
        nextTask.cation ? nextTask.cation.valenceOrbitals : nextTask.element.valenceOrbitals
      )
    );
    setPickedValence(null);
    setPickedCharge(null);
    setPickN(null);
    setPickL(null);
    setPickMl(null);
    setPickMs(null);
  }, []);

  const triggerFinish = useCallback(
    (finalScore: number, finalSolved: number, finalCorrect: number) => {
      const sec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
      setElapsedSec(sec);
      setFinished(true);
      const accuracy = finalSolved > 0 ? Math.round((finalCorrect / finalSolved) * 100) : 0;
      onSessionFinish({
        score: finalScore,
        solved: finalSolved,
        correct: finalCorrect,
        accuracy,
        timeSec: sec,
        seed: duelSeed,
      });
    },
    [duelSeed, onSessionFinish]
  );

  // 90s-Sprint timer
  useEffect(() => {
    if (gameMode !== 'sprint' || finished) return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          triggerFinish(score, solved, correctCount);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [gameMode, finished, score, solved, correctCount, triggerFinish]);

  const multiplier = Math.min(4, 1 + Math.floor(combo / 3));

  const itemId = task.cation ? task.cation.id : task.element.symbol;
  const itemLabel = task.cation
    ? `${task.cation.symbol} (${task.cation.name})`
    : `${task.element.symbol} (${task.element.name})`;

  const finalizeOutcome = useCallback(
    (opts: {
      ok: boolean;
      title: string;
      detail: string;
      errorCategory?: QuantumErrorCategory;
    }) => {
      if (checked) return;
      setChecked(true);
      setFeedback({ ok: opts.ok, title: opts.title, detail: opts.detail });

      // Update TaskScheduler (solvedKeys vs spaced retryQueue)
      schedulerRef.current?.recordOutcome(task.blueprint, opts.ok, usedHintThisTask);

      const nextSolved = solved + 1;
      const nextCorrect = opts.ok ? correctCount + 1 : correctCount;
      const nextCombo = opts.ok ? combo + 1 : 0;
      const nextMult = Math.min(4, 1 + Math.floor(combo / 3));
      const basePts = opts.ok ? (usedHintThisTask ? 6 : 10) : 0;
      const gain = basePts * (gameMode === 'sprint' || isDuel ? nextMult : 1);
      const nextScore = score + gain;

      setSolved(nextSolved);
      setCorrectCount(nextCorrect);
      setCombo(nextCombo);
      setScore(nextScore);

      if (opts.ok) hapticSuccess();
      else hapticError();

      onRecordAttempt({
        itemId,
        label: itemLabel,
        isCorrect: opts.ok,
        xpGain: opts.ok ? (usedHintThisTask ? 6 : 12) : 2,
        combo: nextCombo,
        errorCategory: opts.ok ? undefined : opts.errorCategory,
        usedHint: usedHintThisTask,
      });

      if (gameMode === 'survival' && !opts.ok) {
        const remaining = lives - 1;
        setLives(remaining);
        if (remaining <= 0) {
          window.setTimeout(() => {
            triggerFinish(nextScore, nextSolved, nextCorrect);
          }, 950);
        }
      }
    },
    [
      checked,
      combo,
      correctCount,
      gameMode,
      isDuel,
      itemId,
      itemLabel,
      lives,
      onRecordAttempt,
      score,
      solved,
      task.blueprint,
      triggerFinish,
      usedHintThisTask,
    ]
  );

  const handleNextTask = () => {
    hapticTap();
    if (isDuel && duelDeckRef.current) {
      const nextIdx = stepIdx + 1;
      if (nextIdx >= duelDeckRef.current.length) {
        triggerFinish(score, solved, correctCount);
        return;
      }
      const nextTask = duelDeckRef.current[nextIdx];
      setStepIdx(nextIdx);
      setTask(nextTask);
      initTaskUi(nextTask);
      return;
    }

    const nextTask = schedulerRef.current!.nextTask();
    setStepIdx((i) => i + 1);
    setTask(nextTask);
    initTaskUi(nextTask);
  };

  const handleSpickzettel = () => {
    hapticTap();
    setHintOpen((v) => !v);
    if (!usedHintThisTask) {
      setUsedHintThisTask(true);
      onUseSpickzettel(itemId, itemLabel);
    }
  };

  const canCheck = useMemo(() => {
    if (checked) return false;
    if (task.kind === 'build') {
      if (level === 1 && !task.cation) {
        return bohrShells.some((v) => v > 0);
      }
      // Allow checking once at least 1 electron placed (handles Pd 5s0 4d10 & all cations!)
      return Object.values(orbitalBoxes)
        .flat()
        .some((v) => v > 0);
    }
    if (task.kind === 'bridge') {
      return task.bridgeAskCharge ? pickedCharge !== null : pickedValence !== null;
    }
    if (task.kind === 'code') {
      return pickN !== null && pickL !== null && pickMl !== null && pickMs !== null;
    }
    return false;
  }, [
    checked,
    task.kind,
    task.cation,
    task.bridgeAskCharge,
    level,
    bohrShells,
    orbitalBoxes,
    pickedCharge,
    pickedValence,
    pickN,
    pickL,
    pickMl,
    pickMs,
  ]);

  const handleCheck = () => {
    if (!canCheck) return;

    if (task.kind === 'build') {
      if (level === 1 && !task.cation) {
        const res = validateBohrShells(task.element, bohrShells);
        if (!res.ok) setBohrShells([...task.element.shells]);
        finalizeOutcome(res);
        return;
      }
      const res = validateOrbitalBoxes(task.element, orbitalBoxes, task.cation);
      if (!res.ok) {
        setOrbitalBoxes(
          buildIdealOrbitalBoxes(
            task.cation ? task.cation.valenceOrbitals : task.element.valenceOrbitals
          )
        );
      }
      finalizeOutcome(res);
      return;
    }

    if (task.kind === 'bridge') {
      if (task.bridgeAskCharge && pickedCharge !== null) {
        const ok =
          pickedCharge === task.element.typicalCharge ||
          task.element.acceptedCharges.includes(pickedCharge);
        finalizeOutcome({
          ok,
          title: ok
            ? `Korrekt: ${task.element.symbol} → ${task.element.typicalCharge}`
            : `Typisch für ${task.element.symbol}: ${task.element.typicalCharge}`,
          detail: task.element.valenceInfo,
          errorCategory: ok ? undefined : 'valence',
        });
      } else if (pickedValence !== null) {
        const ok = pickedValence === task.element.valenceElectrons;
        finalizeOutcome({
          ok,
          title: ok
            ? `Korrekt: ${task.element.valenceElectrons} Valenzelektronen`
            : `${task.element.name} hat ${task.element.valenceElectrons} Valenzelektronen`,
          detail: task.element.valenceInfo,
          errorCategory: ok ? undefined : 'valence',
        });
      }
      return;
    }

    if (
      task.kind === 'code' &&
      task.quantumTarget &&
      pickN !== null &&
      pickL !== null &&
      pickMl !== null &&
      pickMs !== null
    ) {
      const res = validateQuantumNumbers(task.quantumTarget, {
        n: pickN,
        l: pickL,
        ml: pickMl,
        ms: pickMs,
      });
      finalizeOutcome(res);
    }
  };

  const handleSwipeResolve = (
    userSaidCorrect: boolean,
    pickedReason: SwipeErrorReason | null
  ) => {
    if (!task.swipeCard) return;
    const card = task.swipeCard;

    if (userSaidCorrect) {
      if (card.isCorrect) {
        finalizeOutcome({
          ok: true,
          title: 'Stimmt – diese Angabe ist korrekt!',
          detail: card.explanation,
        });
      } else {
        finalizeOutcome({
          ok: false,
          title: 'Hier war ein Fehler versteckt!',
          detail: card.explanation,
          errorCategory: mapSwipeReasonToErrorCategory(card.reasonCategory),
        });
      }
      return;
    }

    if (card.isCorrect) {
      finalizeOutcome({
        ok: false,
        title: 'Diese Angabe war eigentlich richtig!',
        detail: card.explanation,
        errorCategory: 'madelung',
      });
      return;
    }

    if (pickedReason === card.reasonCategory) {
      finalizeOutcome({
        ok: true,
        title: `Fehler exakt erkannt (${SWIPE_REASON_LABELS[card.reasonCategory!]})!`,
        detail: card.explanation,
      });
    } else {
      const expectedLbl = card.reasonCategory
        ? SWIPE_REASON_LABELS[card.reasonCategory]
        : 'Aufbau';
      finalizeOutcome({
        ok: false,
        title: `Falsch erkannt, Ursache war: ${expectedLbl}`,
        detail: card.explanation,
        errorCategory: mapSwipeReasonToErrorCategory(card.reasonCategory),
      });
    }
  };

  // --- Summary Screen ---
  if (finished) {
    const accuracy = solved > 0 ? Math.round((correctCount / solved) * 100) : 0;
    const rankInfo = getRankForXp(state.xp);
    const shareText = isDuel
      ? `QUANTEN-COACH Klassen-Duell (${duelSeed}) – ${score} Punkte · ${accuracy}% richtig (${correctCount}/15) in ${elapsedSec}s!`
      : `QUANTEN-COACH Stufe ${level} (${MODE_LABELS[practiceMode]}) – ${score} Punkte · ${accuracy}% richtig!`;

    const handleCopyShare = async () => {
      try {
        if (navigator.share) {
          await navigator.share({ title: 'QUANTEN-COACH Ergebnis', text: shareText });
        } else if (navigator.clipboard) {
          await navigator.clipboard.writeText(shareText);
          setCopiedResult(true);
          window.setTimeout(() => setCopiedResult(false), 2000);
        }
      } catch {
        if (navigator.clipboard) {
          await navigator.clipboard.writeText(shareText).catch(() => {});
          setCopiedResult(true);
          window.setTimeout(() => setCopiedResult(false), 2000);
        }
      }
    };

    return (
      <div className="flex-1 flex flex-col overflow-y-auto px-4 pt-4 pb-28 max-w-lg mx-auto w-full">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 text-center shadow-xs">
          <div className="w-12 h-12 mx-auto rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <Award className="w-6 h-6" />
          </div>
          <h2 className="mt-3 text-xl font-extrabold text-slate-900 dark:text-white">
            {isDuel ? `Duell ${duelSeed} beendet!` : 'Training abgeschlossen!'}
          </h2>
          <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            Rang:{' '}
            <span className="font-bold text-indigo-600 dark:text-indigo-400">
              {rankInfo.current.name}
            </span>{' '}
            · {state.xp} XP
          </p>

          <div className="mt-4 grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Punkte
              </div>
              <div className="text-xl font-extrabold text-indigo-600 dark:text-indigo-400 tabular-nums">
                {score}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Quote
              </div>
              <div className="text-xl font-extrabold text-teal-600 dark:text-teal-400 tabular-nums">
                {accuracy}%
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Zeit
              </div>
              <div className="text-xl font-extrabold text-slate-800 dark:text-slate-100 tabular-nums">
                {elapsedSec}s
              </div>
            </div>
          </div>

          {isDuel && duelSeed && onSaveDuelScore && !duelSaved && (
            <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-left">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                In lokale Klassen-Rangliste eintragen
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={24}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Vorname / Kürzel"
                  className="flex-1 min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                />
                <button
                  type="button"
                  disabled={!playerName.trim()}
                  onClick={() => {
                    onSaveDuelScore({
                      name: playerName.trim(),
                      seed: duelSeed,
                      level,
                      score,
                      accuracy,
                      timeSec: elapsedSec,
                    });
                    setDuelSaved(true);
                    hapticSuccess();
                  }}
                  className="px-4 rounded-xl bg-indigo-600 text-white text-sm font-bold disabled:opacity-40 cursor-pointer"
                >
                  Speichern
                </button>
              </div>
            </div>
          )}

          {duelSaved && (
            <p className="mt-3 text-xs font-bold text-teal-600 dark:text-teal-400">
              In der Klassen-Rangliste gespeichert!
            </p>
          )}

          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={handleCopyShare}
              className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-bold cursor-pointer"
            >
              {copiedResult ? (
                <Copy className="w-4 h-4 text-teal-600" />
              ) : (
                <Share2 className="w-4 h-4" />
              )}
              <span>{copiedResult ? 'Kopiert!' : 'Teilen'}</span>
            </button>
            <button
              type="button"
              onClick={onExit}
              className="flex-1 min-h-[44px] rounded-xl bg-indigo-600 text-white text-sm font-bold cursor-pointer"
            >
              Fertig
            </button>
          </div>
        </div>
      </div>
    );
  }

  const blockAccent =
    task.element.block === 's'
      ? 'text-indigo-600 dark:text-indigo-400'
      : task.element.block === 'p'
        ? 'text-teal-600 dark:text-teal-400'
        : 'text-amber-600 dark:text-amber-400';

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Compact Session Status Strip */}
      <div className="shrink-0 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xs">
        <div className="max-w-lg mx-auto px-3.5 h-10 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              if (solved > 0 && gameMode === 'free') {
                triggerFinish(score, solved, correctCount);
              } else {
                onExit();
              }
            }}
            className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-indigo-600 py-1 pr-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isDuel ? duelSeed : `Stufe ${level}`}</span>
          </button>

          <div className="flex items-center gap-3 text-xs font-bold tabular-nums">
            {isDuel && (
              <span className="text-indigo-600 dark:text-indigo-400">
                {stepIdx + 1} / 15
              </span>
            )}
            {gameMode === 'sprint' && (
              <span
                className={`inline-flex items-center gap-1 ${
                  timeLeft <= 15
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-700 dark:text-slate-200'
                }`}
              >
                <Timer className="w-3.5 h-3.5" />
                {timeLeft}s
              </span>
            )}
            {gameMode === 'survival' && (
              <span className="inline-flex items-center gap-0.5">
                {[0, 1, 2].map((i) => (
                  <Heart
                    key={i}
                    className={`w-3.5 h-3.5 ${
                      i < lives
                        ? 'fill-rose-500 text-rose-500'
                        : 'text-slate-300 dark:text-slate-700'
                    }`}
                  />
                ))}
              </span>
            )}
            {combo >= 2 && (
              <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400">
                <Flame className="w-3.5 h-3.5" />×{multiplier}
              </span>
            )}
            <span className="text-slate-900 dark:text-white">{score} Pkt</span>
          </div>
        </div>
      </div>

      {/* Scrollable Middle Area (fits 390x844 smartphone without scroll) */}
      <div className="flex-1 overflow-y-auto px-3.5 pt-2 pb-24 max-w-lg mx-auto w-full space-y-2.5">
        {/* --- MODE 1: AUFBAU & BESETZEN --- */}
        {task.kind === 'build' && (
          <div className="space-y-2">
            <MiniPSE
              elements={db.elements}
              level={level}
              activeElement={task.element}
            />

            <div className="flex items-baseline justify-between gap-2 px-0.5">
              <div className="min-w-0">
                <span className={`text-lg font-extrabold ${blockAccent}`}>
                  {task.cation ? task.cation.symbol : task.element.symbol}
                </span>
                <span className="ml-2 text-sm font-bold text-slate-900 dark:text-white">
                  {task.cation ? task.cation.name : task.element.name}
                </span>
              </div>
              <span className="shrink-0 font-mono text-xs font-bold text-slate-500 dark:text-slate-400">
                Z = {task.element.z} · P{task.element.period}
              </span>
            </div>

            {level === 1 && !task.cation ? (
              <BohrShellModel
                symbol={task.element.symbol}
                z={task.element.z}
                shellCount={task.element.shells.length}
                shells={bohrShells}
                disabled={checked}
                onChange={setBohrShells}
              />
            ) : (
              <OrbitalBoxes
                coreLabel={task.cation ? task.cation.coreLabel : task.element.coreLabel}
                boxes={orbitalBoxes}
                disabled={checked}
                enableShapePreview={level >= 2}
                onChange={setOrbitalBoxes}
              />
            )}
          </div>
        )}

        {/* --- MODE 2: PSE -> VALENZ & WERTIGKEIT --- */}
        {task.kind === 'bridge' && (
          <div className="space-y-2.5">
            <MiniPSE
              elements={db.elements}
              level={level}
              activeElement={task.element}
            />

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 flex items-center justify-between gap-2">
              <div>
                <div className="flex items-baseline gap-2">
                  <span className={`text-2xl font-extrabold ${blockAccent}`}>
                    {task.element.symbol}
                  </span>
                  <span className="text-base font-extrabold text-slate-900 dark:text-white">
                    {task.element.name}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Z = {task.element.z} · {task.element.period}. Periode ·{' '}
                  {task.element.mainGroup
                    ? `${task.element.mainGroup}. Hauptgruppe`
                    : `Nebengruppe (Gr. ${task.element.iupacGroup})`}
                </p>
              </div>
              <span className={`font-mono text-xs font-extrabold uppercase ${blockAccent}`}>
                {task.element.block}-Block
              </span>
            </div>

            <p className="text-sm font-bold text-slate-800 dark:text-slate-100 px-0.5">
              {task.bridgeAskCharge
                ? 'Welche typische Ionenladung bzw. Wertigkeit zeigt dieses Element?'
                : 'Wie viele Valenzelektronen besitzt dieses Atom?'}
            </p>

            {task.bridgeAskCharge && task.chargeOptions ? (
              <div className="grid grid-cols-2 gap-2">
                {task.chargeOptions.map((opt) => {
                  const isSel = pickedCharge === opt;
                  const isRight =
                    checked &&
                    (opt === task.element.typicalCharge ||
                      task.element.acceptedCharges.includes(opt));
                  const isWrong = checked && isSel && !isRight;
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={checked}
                      onClick={() => {
                        hapticTap();
                        setPickedCharge(opt);
                      }}
                      className={`min-h-[48px] rounded-xl border text-base font-extrabold transition cursor-pointer ${
                        isRight
                          ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-200'
                          : isWrong
                            ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200'
                            : isSel
                              ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-200 ring-1 ring-indigo-500'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:border-indigo-400'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            ) : (
              task.valenceOptions && (
                <div className="grid grid-cols-4 gap-2">
                  {task.valenceOptions.map((num) => {
                    const isSel = pickedValence === num;
                    const isRight = checked && num === task.element.valenceElectrons;
                    const isWrong = checked && isSel && !isRight;
                    return (
                      <button
                        key={num}
                        type="button"
                        disabled={checked}
                        onClick={() => {
                          hapticTap();
                          setPickedValence(num);
                        }}
                        className={`min-h-[50px] rounded-xl border text-lg font-extrabold tabular-nums transition cursor-pointer ${
                          isRight
                            ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-200'
                            : isWrong
                              ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200'
                              : isSel
                                ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-200 ring-1 ring-indigo-500'
                                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:border-indigo-400'
                        }`}
                      >
                        {num}
                      </button>
                    );
                  })}
                </div>
              )
            )}
          </div>
        )}

        {/* --- MODE 3A: FEHLERSUCHE SWIPE-KARTE --- */}
        {task.kind === 'error' && task.swipeCard && (
          <QuantumSwipeCard
            key={task.id}
            elements={db.elements}
            activeElement={task.element}
            level={level}
            card={task.swipeCard}
            checked={checked}
            onResolve={handleSwipeResolve}
          />
        )}

        {/* --- MODE 3B: QUANTENZAHLEN-CODEKNACKER (STUFE 3, n = 1..5!) --- */}
        {task.kind === 'code' && task.quantumTarget && (
          <div className="space-y-2.5 no-select">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <span className={`text-lg font-extrabold ${blockAccent}`}>
                    {task.element.symbol}
                  </span>
                  <span className="ml-2 text-sm font-extrabold text-slate-900 dark:text-white">
                    {task.element.name}
                  </span>
                </div>
                <span className="font-mono text-xs font-bold text-slate-500 dark:text-slate-400">
                  Z = {task.element.z} · Unterniveau {task.quantumTarget.subshell}
                </span>
              </div>

              {/* Highlighted Target Electron inside its Subshell */}
              <div className="flex flex-col items-center gap-1 pt-0.5">
                <div className="flex items-center gap-1.5">
                  {task.quantumTarget.boxes.map((val, idx) => {
                    const isTargetBox = idx === task.quantumTarget!.boxIndex;
                    const info = parseSubshell(task.quantumTarget!.subshell);
                    const mlLbl = info.mlValues[idx] > 0 ? `+${info.mlValues[idx]}` : String(info.mlValues[idx]);
                    return (
                      <div key={idx} className="flex flex-col items-center gap-0.5">
                        <div
                          className={`w-10 h-10 rounded-xl border-2 flex items-center justify-center font-mono text-base font-extrabold ${
                            isTargetBox
                              ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 ring-2 ring-indigo-400/70'
                              : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-slate-400'
                          }`}
                        >
                          {val === 1 && (
                            <span
                              className={
                                isTargetBox
                                  ? 'text-indigo-600 dark:text-indigo-300 animate-electron-pulse'
                                  : ''
                              }
                            >
                              ↑
                            </span>
                          )}
                          {val === 2 && (
                            <span className="inline-flex">
                              <span className={isTargetBox ? 'text-slate-400' : ''}>↑</span>
                              <span
                                className={
                                  isTargetBox
                                    ? 'text-indigo-600 dark:text-indigo-300 animate-electron-pulse'
                                    : ''
                                }
                              >
                                ↓
                              </span>
                            </span>
                          )}
                        </div>
                        <span className="text-[9px] font-mono text-slate-400">{mlLbl}</span>
                      </div>
                    );
                  })}
                </div>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Bestimme die 4 Quantenzahlen des markierten Elektrons:
                </p>
              </div>
            </div>

            {/* n = 1, 2, 3, 4, 5 */}
            <div className="space-y-1">
              <div className="text-[11px] font-extrabold text-slate-600 dark:text-slate-300">
                Hauptquantenzahl <span className="font-mono text-indigo-600 dark:text-indigo-400">n</span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 4, 5].map((nVal) => {
                  const sel = pickN === nVal;
                  const right = checked && nVal === task.quantumTarget?.n;
                  const wrong = checked && sel && !right;
                  return (
                    <button
                      key={nVal}
                      type="button"
                      disabled={checked}
                      onClick={() => {
                        hapticTap();
                        setPickN(nVal);
                      }}
                      className={`min-h-[40px] rounded-xl border font-mono text-sm font-extrabold transition cursor-pointer ${
                        right
                          ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-200'
                          : wrong
                            ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200'
                            : sel
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {nVal}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* l = 0 (s), 1 (p), 2 (d) */}
            <div className="space-y-1">
              <div className="text-[11px] font-extrabold text-slate-600 dark:text-slate-300">
                Nebenquantenzahl <span className="font-mono text-teal-600 dark:text-teal-400">l</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { v: 0, lbl: '0 (s)' },
                    { v: 1, lbl: '1 (p)' },
                    { v: 2, lbl: '2 (d)' },
                  ] as const
                ).map(({ v, lbl }) => {
                  const sel = pickL === v;
                  const right = checked && v === task.quantumTarget?.l;
                  const wrong = checked && sel && !right;
                  return (
                    <button
                      key={v}
                      type="button"
                      disabled={checked}
                      onClick={() => {
                        hapticTap();
                        setPickL(v);
                      }}
                      className={`min-h-[40px] rounded-xl border font-mono text-xs font-extrabold transition cursor-pointer ${
                        right
                          ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-200'
                          : wrong
                            ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200'
                            : sel
                              ? 'border-teal-600 bg-teal-600 text-white'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {lbl}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* m_l = -2, -1, 0, +1, +2 */}
            <div className="space-y-1">
              <div className="text-[11px] font-extrabold text-slate-600 dark:text-slate-300">
                Magnetquantenzahl <span className="font-mono text-amber-600 dark:text-amber-400">mₗ</span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {[-2, -1, 0, 1, 2].map((mlVal) => {
                  const sel = pickMl === mlVal;
                  const right = checked && mlVal === task.quantumTarget?.ml;
                  const wrong = checked && sel && !right;
                  const outOfRange = pickL !== null && Math.abs(mlVal) > pickL;
                  return (
                    <button
                      key={mlVal}
                      type="button"
                      disabled={checked}
                      onClick={() => {
                        hapticTap();
                        setPickMl(mlVal);
                      }}
                      className={`min-h-[40px] rounded-xl border font-mono text-xs font-extrabold transition cursor-pointer ${
                        right
                          ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-200'
                          : wrong
                            ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200'
                            : sel
                              ? 'border-amber-600 bg-amber-600 text-white'
                              : outOfRange
                                ? 'border-slate-200/60 dark:border-slate-800/60 bg-slate-50 dark:bg-slate-900/40 text-slate-300 dark:text-slate-600'
                                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {mlVal > 0 ? `+${mlVal}` : mlVal}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* m_s = +1/2, -1/2 */}
            <div className="space-y-1">
              <div className="text-[11px] font-extrabold text-slate-600 dark:text-slate-300">
                Spinquantenzahl <span className="font-mono text-indigo-600 dark:text-indigo-400">mₛ</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { v: '+1/2', lbl: '+½ (↑)' },
                    { v: '-1/2', lbl: '−½ (↓)' },
                  ] as const
                ).map(({ v, lbl }) => {
                  const sel = pickMs === v;
                  const right = checked && v === task.quantumTarget?.ms;
                  const wrong = checked && sel && !right;
                  return (
                    <button
                      key={v}
                      type="button"
                      disabled={checked}
                      onClick={() => {
                        hapticTap();
                        setPickMs(v);
                      }}
                      className={`min-h-[40px] rounded-xl border font-mono text-xs font-extrabold transition cursor-pointer ${
                        right
                          ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-200'
                          : wrong
                            ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200'
                            : sel
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {lbl}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Spickzettel Drawer */}
        {hintOpen && !checked && (
          <div className="rounded-xl border border-indigo-200 dark:border-indigo-800/70 bg-indigo-50/75 dark:bg-indigo-950/35 px-3 py-2 text-xs text-indigo-900 dark:text-indigo-200">
            <span className="font-extrabold">Spickzettel: </span>
            {task.cation ? task.cation.hint : task.element.hint}
          </div>
        )}

        {/* Diagnostic Feedback */}
        {feedback && (
          <div
            className={`rounded-xl border p-2.5 flex items-start gap-2 ${
              feedback.ok
                ? 'border-teal-300 dark:border-teal-800 bg-teal-50/85 dark:bg-teal-950/40'
                : 'border-rose-300 dark:border-rose-800 bg-rose-50/85 dark:bg-rose-950/40'
            }`}
          >
            {feedback.ok ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-teal-600 dark:text-teal-400 mt-0.5" />
            ) : (
              <XCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
            )}
            <div className="min-w-0 flex-1">
              <p
                className={`text-xs font-extrabold leading-snug ${
                  feedback.ok
                    ? 'text-teal-900 dark:text-teal-200'
                    : 'text-rose-900 dark:text-rose-200'
                }`}
              >
                {feedback.title}
              </p>
              <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-300 leading-snug">
                {feedback.detail}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Fixed Bottom Action Bar (never pushed off-screen!) */}
      <div
        className="fixed bottom-0 left-0 right-0 z-50 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md"
        style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
      >
        <div className="max-w-lg mx-auto px-3.5 pt-2.5 flex items-center gap-2.5">
          {!checked && (
            <button
              type="button"
              onClick={handleSpickzettel}
              aria-label="Spickzettel anzeigen"
              className={`min-h-[46px] px-3.5 rounded-xl border inline-flex items-center justify-center gap-1.5 text-xs font-bold transition cursor-pointer ${
                hintOpen
                  ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>Tipp</span>
            </button>
          )}

          {!checked ? (
            <button
              type="button"
              disabled={!canCheck}
              onClick={handleCheck}
              className="flex-1 min-h-[46px] rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-600 text-white text-sm font-extrabold shadow-xs active:scale-[0.99] transition cursor-pointer disabled:cursor-not-allowed"
            >
              {task.kind === 'error' ? 'Wische oder wähle oben' : 'Prüfen'}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleNextTask}
              className="flex-1 min-h-[46px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-extrabold inline-flex items-center justify-center gap-1.5 shadow-xs active:scale-[0.99] transition cursor-pointer"
            >
              <span>{isDuel && stepIdx >= 14 ? 'Ergebnis ansehen' : 'Nächste Aufgabe'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
