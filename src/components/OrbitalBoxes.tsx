import React, { useEffect, useRef, useState } from 'react';
import { Eye, RotateCcw } from 'lucide-react';
import { CORE_EXPANSIONS, formatLiveConfig } from '../engine/quantumEngine';
import { BlockType, Spin, SubshellState, TargetElectronRef } from '../types/chemistry';
import { haptics } from '../utils/haptics';
import { OrbitalPreviewPopover, OrbitalPreviewTarget } from './OrbitalPreviewPopover';

interface OrbitalBoxesProps {
  coreLabel: string;
  subshells: SubshellState[];
  readOnly?: boolean;
  showMlLabels?: boolean;
  highlightElectron?: TargetElectronRef | null;
  /** Enables the "Orbitalform" toggle & long-press preview (Level 2 & 3 Aufbau & Besetzen) */
  enableOrbitalPreview?: boolean;
  onChange?: (next: SubshellState[]) => void;
}

type TapMode = 'auto' | 'up' | 'down';

function blockClasses(block: BlockType) {
  if (block === 's') {
    return {
      border: 'border-indigo-300 dark:border-indigo-700',
      activeBg: 'bg-indigo-50/75 dark:bg-indigo-950/45',
      label: 'text-[#4f46e5] dark:text-indigo-400',
      arrowUp: 'text-[#4f46e5] dark:text-indigo-300',
      arrowDown: 'text-indigo-700 dark:text-indigo-200',
      previewRing: 'ring-2 ring-indigo-500/75 dark:ring-indigo-400/80 ring-offset-1 dark:ring-offset-[#131c31]',
    };
  }
  if (block === 'p') {
    return {
      border: 'border-teal-300 dark:border-teal-700',
      activeBg: 'bg-teal-50/75 dark:bg-teal-950/45',
      label: 'text-[#0d9488] dark:text-teal-400',
      arrowUp: 'text-[#0d9488] dark:text-teal-300',
      arrowDown: 'text-teal-700 dark:text-teal-200',
      previewRing: 'ring-2 ring-teal-500/75 dark:ring-teal-400/80 ring-offset-1 dark:ring-offset-[#131c31]',
    };
  }
  return {
    border: 'border-amber-300 dark:border-amber-700',
    activeBg: 'bg-amber-50/75 dark:bg-amber-950/45',
    label: 'text-[#d97706] dark:text-amber-400',
    arrowUp: 'text-[#d97706] dark:text-amber-300',
    arrowDown: 'text-amber-700 dark:text-amber-200',
    previewRing: 'ring-2 ring-amber-500/80 dark:ring-amber-400/80 ring-offset-1 dark:ring-offset-[#131c31]',
  };
}

export const OrbitalBoxes: React.FC<OrbitalBoxesProps> = ({
  coreLabel,
  subshells,
  readOnly = false,
  showMlLabels = false,
  highlightElectron = null,
  enableOrbitalPreview = false,
  onChange,
}) => {
  const [coreExpanded, setCoreExpanded] = useState(false);
  const [tapMode, setTapMode] = useState<TapMode>('auto');
  const [previewMode, setPreviewMode] = useState(false);
  const [previewTarget, setPreviewTarget] = useState<OrbitalPreviewTarget | null>(null);
  const [emptyHint, setEmptyHint] = useState<string | null>(null);

  const longPressTimer = useRef<number | null>(null);
  const longPressTriggered = useRef(false);
  const emptyHintTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (longPressTimer.current !== null) clearTimeout(longPressTimer.current);
      if (emptyHintTimer.current !== null) clearTimeout(emptyHintTimer.current);
    };
  }, []);

  const liveConfig = formatLiveConfig(coreLabel, subshells);
  const totalValence = subshells.reduce(
    (sum, s) => sum + s.boxes.reduce((bSum, b) => bSum + b.spins.length, 0),
    0
  );

  const showEmptyBoxHint = () => {
    haptics.warning();
    setEmptyHint('Erst besetzen');
    if (emptyHintTimer.current !== null) clearTimeout(emptyHintTimer.current);
    emptyHintTimer.current = window.setTimeout(() => {
      setEmptyHint(null);
    }, 1800);
  };

  const openOrbitalPreview = (subIdx: number, boxIdx: number) => {
    const sub = subshells[subIdx];
    const box = sub?.boxes[boxIdx];
    if (!sub || !box) return;
    if (box.spins.length === 0) {
      showEmptyBoxHint();
      return;
    }
    haptics.tap();
    setPreviewTarget({
      subshellId: sub.id,
      n: sub.n,
      l: sub.l,
      block: sub.block,
      boxIndex: boxIdx,
      ml: box.ml,
      spins: [...box.spins],
    });
  };

  const applyBoxAction = (subIdx: number, boxIdx: number, forcedSpin?: Spin) => {
    if (readOnly || !onChange) return;
    haptics.tap();

    const next = subshells.map((s, si) => ({
      ...s,
      boxes: s.boxes.map((b, bi) => {
        if (si !== subIdx || bi !== boxIdx) return { ...b, spins: [...b.spins] };

        const cur = [...b.spins];
        if (forcedSpin) {
          if (cur.length < 2) return { ...b, spins: [...cur, forcedSpin] };
          return { ...b, spins: [] };
        }

        if (tapMode === 'up' || tapMode === 'down') {
          if (cur.length < 2) return { ...b, spins: [...cur, tapMode] };
          return { ...b, spins: [] };
        }

        // Default intuitive 1-Tap cycle: empty -> ↑ -> ↑↓ -> empty
        if (cur.length === 0) return { ...b, spins: ['up' as Spin] };
        if (cur.length === 1) return { ...b, spins: [cur[0], cur[0] === 'up' ? ('down' as Spin) : ('up' as Spin)] };
        return { ...b, spins: [] };
      }),
    }));

    onChange(next);
  };

  const clearAll = () => {
    if (readOnly || !onChange) return;
    haptics.tap();
    onChange(
      subshells.map((s) => ({
        ...s,
        boxes: s.boxes.map((b) => ({ ...b, spins: [] })),
      }))
    );
  };

  const handlePointerDown = (subIdx: number, boxIdx: number) => {
    if (!enableOrbitalPreview || previewMode) return;
    const box = subshells[subIdx]?.boxes[boxIdx];
    if (!box || box.spins.length === 0) return;
    longPressTriggered.current = false;
    longPressTimer.current = window.setTimeout(() => {
      longPressTriggered.current = true;
      openOrbitalPreview(subIdx, boxIdx);
    }, 450);
  };

  const handlePointerUpOrLeave = () => {
    if (longPressTimer.current !== null) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const handleBoxClick = (subIdx: number, boxIdx: number) => {
    if (longPressTriggered.current) {
      longPressTriggered.current = false;
      return;
    }
    if (enableOrbitalPreview && previewMode) {
      openOrbitalPreview(subIdx, boxIdx);
      return;
    }
    applyBoxAction(subIdx, boxIdx);
  };

  const coreDetail = coreLabel ? CORE_EXPANSIONS[coreLabel] : null;

  return (
    <div className="no-select w-full relative">
      {/* Top row: Noble gas core pill + Orbitalform toggle + live configuration */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {coreLabel ? (
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                setCoreExpanded((v) => !v);
              }}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/90 text-xs font-mono font-semibold text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600 transition-colors whitespace-nowrap"
              title="Tippen zum Aufklappen der inneren Schalen"
            >
              {coreExpanded && coreDetail ? `${coreLabel} = ${coreDetail}` : coreLabel}
            </button>
          ) : (
            <span className="text-xs font-mono text-slate-400">1. Periode</span>
          )}

          {/* Unobtrusive "Orbitalform" preview mode toggle (Level 2 & 3 Aufbau only) */}
          {enableOrbitalPreview && (
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                setPreviewMode((v) => !v);
                setEmptyHint(null);
              }}
              aria-pressed={previewMode}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-all whitespace-nowrap ${
                previewMode
                  ? 'border-[#4f46e5] bg-[#4f46e5] text-white shadow-xs'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Orbitalform</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {!readOnly && (
            <span className="text-xs font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-200">
              {liveConfig}
            </span>
          )}
          {!readOnly && totalValence > 0 && (
            <button
              type="button"
              onClick={clearAll}
              aria-label="Alle Kästchen leeren"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Inline brief hint when tapping an empty box while Orbitalform is ON */}
      {emptyHint && (
        <div
          role="status"
          className="mb-1.5 text-center text-[11px] font-bold text-[#d97706] dark:text-amber-400"
        >
          {emptyHint} – zuerst Elektronen einfüllen, dann Orbitalform ansehen.
        </div>
      )}

      {/* Orbital Boxes grouped by subshell with subtle energy elevation offset */}
      <div className="flex flex-wrap items-end justify-center gap-3.5 py-1.5 px-1">
        {subshells.map((sub, subIdx) => {
          const styles = blockClasses(sub.block);
          const energyOffsetClass =
            sub.block === 'p' ? '-translate-y-1.5' : sub.block === 'd' ? '-translate-y-2' : '';

          const isCompactD = sub.boxes.length === 5;

          return (
            <div
              key={sub.id}
              className={`flex flex-col items-center transition-transform ${energyOffsetClass}`}
            >
              <span className={`text-xs font-mono font-bold mb-1 ${styles.label}`}>
                {sub.id}
              </span>

              <div className="flex items-center gap-1">
                {sub.boxes.map((box, boxIdx) => {
                  const isPauliBroken = box.spins.length === 2 && box.spins[0] === box.spins[1];
                  const isBoxTargeted =
                    highlightElectron?.subshellId === sub.id &&
                    highlightElectron?.boxIndex === boxIdx;
                  const canInspectNow = enableOrbitalPreview && previewMode && box.spins.length > 0;
                  const boxDisabled = readOnly && !(enableOrbitalPreview && previewMode);

                  return (
                    <div key={`${sub.id}-${box.ml}`} className="flex flex-col items-center">
                      <button
                        type="button"
                        disabled={boxDisabled}
                        onPointerDown={() => handlePointerDown(subIdx, boxIdx)}
                        onPointerUp={handlePointerUpOrLeave}
                        onPointerLeave={handlePointerUpOrLeave}
                        onPointerCancel={handlePointerUpOrLeave}
                        onClick={() => handleBoxClick(subIdx, boxIdx)}
                        aria-label={`${sub.id} Kästchen m_l=${box.ml}`}
                        className={`${
                          isCompactD ? 'w-[46px] h-[48px]' : 'w-[52px] h-[52px]'
                        } rounded-xl border-2 flex items-center justify-center gap-0.5 transition-all ${
                          isPauliBroken
                            ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/50'
                            : isBoxTargeted
                              ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/50 ring-2 ring-amber-400/50'
                              : box.spins.length > 0
                                ? `${styles.border} ${styles.activeBg}`
                                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/60'
                        } ${canInspectNow ? styles.previewRing : ''} ${
                          !boxDisabled ? 'cursor-pointer active:scale-95 hover:brightness-98' : 'cursor-default'
                        }`}
                      >
                        {box.spins.length === 0 ? (
                          <span className="text-slate-300 dark:text-slate-700 text-xs font-mono">·</span>
                        ) : (
                          box.spins.map((spin, sIdx) => {
                            const isTargetSpin =
                              isBoxTargeted && highlightElectron?.spinIndex === sIdx;
                            return (
                              <span
                                key={sIdx}
                                className={`text-xl font-extrabold leading-none ${
                                  isTargetSpin
                                    ? 'text-rose-600 dark:text-rose-400 animate-electron-pulse'
                                    : isPauliBroken
                                      ? 'text-rose-600 dark:text-rose-400'
                                      : spin === 'up'
                                        ? styles.arrowUp
                                        : styles.arrowDown
                                }`}
                              >
                                {spin === 'up' ? '↑' : '↓'}
                              </span>
                            );
                          })
                        )}
                      </button>

                      {showMlLabels && (
                        <span
                          className={`mt-1 text-[10px] font-mono tabular-nums ${
                            isBoxTargeted
                              ? 'font-bold text-rose-600 dark:text-rose-400'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {box.ml > 0 ? `+${box.ml}` : box.ml}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Compact single-spin / auto mode selector OR Orbitalform guidance strip */}
      {!readOnly && (
        <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px]">
          <span className="text-slate-400 dark:text-slate-500 truncate">
            {previewMode
              ? 'Vorschau aktiv: besetztes Kästchen antippen'
              : tapMode === 'auto'
                ? enableOrbitalPreview
                  ? 'Tap: ↑/↑↓ · Halten: Orbitalform'
                  : '1× Tap: ↑ · 2×: ↑↓ · 3×: leer'
                : `Einzelspin-Modus: fügt ${tapMode === 'up' ? '↑' : '↓'} hinzu`}
          </span>

          {!previewMode && (
            <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 shrink-0">
              {(
                [
                  { id: 'auto', label: 'Auto' },
                  { id: 'up', label: '↑' },
                  { id: 'down', label: '↓' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    setTapMode(opt.id);
                  }}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    tapMode === opt.id
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Floating Orbital Shape Preview Popover */}
      <OrbitalPreviewPopover
        target={previewTarget}
        onClose={() => setPreviewTarget(null)}
      />
    </div>
  );
};

