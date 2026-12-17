import React, { useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { MiniPSE } from './MiniPSE';
import { parseSubshell, SWIPE_REASON_LABELS } from '../engine/quantumEngine';
import type {
  ElementEntry,
  LevelId,
  SwipeErrorCardData,
  SwipeErrorReason,
} from '../types/quantum';

interface QuantumSwipeCardProps {
  elements: ElementEntry[];
  activeElement: ElementEntry;
  level: LevelId;
  card: SwipeErrorCardData;
  checked: boolean;
  onResolve: (userSaidCorrect: boolean, reason: SwipeErrorReason | null) => void;
}

const SWIPE_THRESHOLD = 68;

export const QuantumSwipeCard: React.FC<QuantumSwipeCardProps> = ({
  elements,
  activeElement,
  level,
  card,
  checked,
  onResolve,
}) => {
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [awaitingReason, setAwaitingReason] = useState(false);
  const startXRef = useRef<number | null>(null);

  const reasons: SwipeErrorReason[] =
    level === 1
      ? ['madelung', 'valence']
      : level === 2
        ? ['hund', 'madelung', 'valence', 'pauli']
        : ['hund', 'madelung', 'exception', 'pauli'];

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (checked || awaitingReason) return;
    if ((e.target as HTMLElement).closest('button')) return;
    startXRef.current = e.clientX;
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || startXRef.current === null || checked || awaitingReason) return;
    const dx = e.clientX - startXRef.current;
    setDragX(Math.max(-130, Math.min(130, dx)));
  };

  const finishDrag = () => {
    if (!dragging) return;
    setDragging(false);
    const dx = dragX;
    setDragX(0);
    startXRef.current = null;

    if (dx >= SWIPE_THRESHOLD) {
      onResolve(true, null);
    } else if (dx <= -SWIPE_THRESHOLD) {
      setAwaitingReason(true);
    }
  };

  const swipeTint =
    dragX > 24
      ? 'ring-2 ring-teal-500/70'
      : dragX < -24
        ? 'ring-2 ring-rose-500/70'
        : '';

  return (
    <div className="space-y-2 no-select">
      {/* Contextual Mini-PSE above Swipe Card (compact so no scroll on 390x844) */}
      <MiniPSE
        elements={elements}
        level={level}
        activeElement={activeElement}
        compact
      />

      {/* Swipeable Claim Card */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        style={{
          transform:
            dragX !== 0
              ? `translateX(${dragX}px) rotate(${(dragX * 0.04).toFixed(2)}deg)`
              : undefined,
          transition: dragging ? 'none' : 'transform 180ms ease-out',
        }}
        className={`relative rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 shadow-xs space-y-2 ${swipeTint}`}
      >
        {dragX > 28 && (
          <div className="pointer-events-none absolute top-2.5 left-2.5 z-20 px-2 py-0.5 rounded-md bg-teal-600 text-white text-[11px] font-extrabold">
            RICHTIG
          </div>
        )}
        {dragX < -28 && (
          <div className="pointer-events-none absolute top-2.5 right-2.5 z-20 px-2 py-0.5 rounded-md bg-rose-600 text-white text-[11px] font-extrabold">
            FALSCH
          </div>
        )}

        <div className="text-center">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Fehlersuche (← Falsch · Richtig →)
          </p>
          <p className="text-sm font-extrabold text-slate-900 dark:text-white mt-0.5">
            {card.claimTitle}
          </p>
          <p className="mt-1 font-mono text-sm font-bold text-indigo-700 dark:text-indigo-300 bg-slate-50 dark:bg-slate-800/70 rounded-lg px-2.5 py-1.5 inline-block">
            {card.claimNotation}
          </p>
        </div>

        {/* Optional mini read-only orbital boxes for Stufe 2 & 3 */}
        {card.claimBoxes && (
          <div className="flex flex-wrap items-end justify-center gap-2.5 pt-1">
            {Object.entries(card.claimBoxes).map(([sub, row]) => {
              const info = parseSubshell(sub);
              const colorClass =
                info.type === 's'
                  ? 'border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300'
                  : info.type === 'p'
                    ? 'border-teal-300 dark:border-teal-700 text-teal-700 dark:text-teal-300'
                    : 'border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300';
              return (
                <div key={sub} className="flex flex-col items-center gap-0.5">
                  <span className="text-[10px] font-mono font-bold text-slate-500 dark:text-slate-400">
                    {sub}
                  </span>
                  <div className="flex gap-0.5">
                    {row.map((val, idx) => (
                      <div
                        key={idx}
                        className={`w-7 h-7 rounded-md border flex items-center justify-center font-mono text-xs font-extrabold bg-slate-50/70 dark:bg-slate-800/60 ${colorClass}`}
                      >
                        {val === 1 ? '↑' : val === 2 ? '↑↓' : ''}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Anti-Rate-Check after selecting Falsch */}
      {!checked && awaitingReason && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-700/70 bg-amber-50/80 dark:bg-amber-950/30 p-2.5">
          <p className="text-xs font-bold text-amber-900 dark:text-amber-200 mb-1.5">
            Anti-Rate-Check: Welche Regel wurde verletzt?
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {reasons.map((reason) => (
              <button
                key={reason}
                type="button"
                onClick={() => {
                  setAwaitingReason(false);
                  onResolve(false, reason);
                }}
                className="min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-bold border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:border-indigo-500 active:scale-[0.98] transition cursor-pointer"
              >
                {SWIPE_REASON_LABELS[reason]}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* One-handed Falsch / Richtig buttons */}
      {!checked && !awaitingReason && (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setAwaitingReason(true)}
            className="min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 font-bold text-sm active:scale-[0.98] transition cursor-pointer"
          >
            <X className="w-4 h-4 stroke-[2.5]" />
            <span>Falsch</span>
          </button>
          <button
            type="button"
            onClick={() => onResolve(true, null)}
            className="min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl border border-teal-200 dark:border-teal-900/70 bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 font-bold text-sm active:scale-[0.98] transition cursor-pointer"
          >
            <Check className="w-4 h-4 stroke-[2.5]" />
            <span>Richtig</span>
          </button>
        </div>
      )}
    </div>
  );
};
