import React, { useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { ElementData, RuleCategory, SwipeStatement } from '../types/chemistry';
import { haptics } from '../utils/haptics';
import { BohrShellModel } from './BohrShellModel';
import { OrbitalBoxes } from './OrbitalBoxes';

interface SwipeCardProps {
  element: ElementData;
  swipe: SwipeStatement;
  level: 1 | 2 | 3;
  disabled: boolean;
  onDecide: (userSaysCorrect: boolean, chosenViolation?: RuleCategory) => void;
}

export const SwipeCard: React.FC<SwipeCardProps> = ({
  element,
  swipe,
  level,
  disabled,
  onDecide,
}) => {
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [awaitingViolation, setAwaitingViolation] = useState(false);
  const startX = useRef<number | null>(null);

  const handleDecision = (saysCorrect: boolean) => {
    if (disabled || awaitingViolation) return;
    haptics.tap();
    if (!saysCorrect && !swipe.isCorrect && swipe.violationChoices.length > 0) {
      // Trigger Anti-Rate-Check: student correctly spotted an error, now identify which rule was broken!
      setAwaitingViolation(true);
      setDragX(0);
      return;
    }
    onDecide(saysCorrect);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (disabled || awaitingViolation) return;
    startX.current = e.clientX;
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || startX.current === null || disabled || awaitingViolation) return;
    const delta = e.clientX - startX.current;
    setDragX(Math.max(-130, Math.min(130, delta)));
  };

  const handlePointerUp = () => {
    if (!isDragging) return;
    setIsDragging(false);
    if (dragX > 65) {
      setDragX(0);
      handleDecision(true);
    } else if (dragX < -65) {
      setDragX(0);
      handleDecision(false);
    } else {
      setDragX(0);
    }
    startX.current = null;
  };

  const swipeHint =
    dragX > 25 ? 'right' : dragX < -25 ? 'left' : null;

  return (
    <div className="no-select w-full flex flex-col gap-2">
      {/* Draggable Card */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{
          transform: `translateX(${dragX}px) rotate(${dragX * 0.04}deg)`,
          transition: isDragging ? 'none' : 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
        className={`relative rounded-2xl border-2 bg-white dark:bg-[#131c31] px-3 py-2.5 touch-pan-y transition-colors ${
          swipeHint === 'right'
            ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/30'
            : swipeHint === 'left'
              ? 'border-rose-500 bg-rose-50/40 dark:bg-rose-950/30'
              : 'border-slate-200 dark:border-slate-800'
        }`}
      >
        {/* Swipe direction overlay */}
        {swipeHint && (
          <div
            className={`absolute top-2 right-2.5 text-xs font-bold px-2 py-0.5 rounded-md ${
              swipeHint === 'right'
                ? 'bg-emerald-600 text-white'
                : 'bg-rose-600 text-white'
            }`}
          >
            {swipeHint === 'right' ? 'RICHTIG →' : '← FALSCH'}
          </div>
        )}

        {/* Content depending on swipe statement kind */}
        {swipe.kind === 'quantum_set' && swipe.displayQuantum ? (
          <div className="py-2.5 flex flex-col items-center text-center">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
              Ist dieser Quantenzahlen-Satz physikalisch möglich?
            </p>
            <div className="grid grid-cols-4 gap-2 w-full max-w-[300px]">
              {[
                { k: 'n', v: String(swipe.displayQuantum.n) },
                { k: 'l', v: String(swipe.displayQuantum.l) },
                { k: 'mₗ', v: swipe.displayQuantum.ml > 0 ? `+${swipe.displayQuantum.ml}` : String(swipe.displayQuantum.ml) },
                { k: 'mₛ', v: swipe.displayQuantum.ms },
              ].map((item) => (
                <div
                  key={item.k}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 py-2 flex flex-col items-center"
                >
                  <span className="text-[11px] font-mono text-slate-400">{item.k}</span>
                  <span className="text-lg font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {item.v}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : swipe.kind === 'shells' && swipe.displayShells ? (
          <div className="flex flex-col items-center">
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-0.5 text-center">
              Stimmt diese Schalenbesetzung für <strong className="text-slate-800 dark:text-slate-100">{element.name} ({element.symbol}, Z={element.z})</strong>?
            </p>
            <BohrShellModel shells={swipe.displayShells} symbol={element.symbol} readOnly extraCompact />
          </div>
        ) : swipe.kind === 'valence_claim' && swipe.displayShells ? (
          <div className="flex flex-col items-center">
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-0.5 text-center">
              Stimmt die typische Ionenladung / Wertigkeit für <strong className="text-slate-800 dark:text-slate-100">{element.name} ({element.symbol})</strong>?
            </p>
            <BohrShellModel shells={swipe.displayShells} symbol={element.symbol} readOnly extraCompact />
            <div className="mt-1.5 px-3 py-1 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-xs font-bold text-[#4f46e5] dark:text-indigo-300">
              Behauptung: {swipe.displayChargeClaim}
            </div>
          </div>
        ) : swipe.displaySubshells ? (
          <div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-1 text-center">
              Stimmt diese Besetzung für <strong className="text-slate-800 dark:text-slate-100">{element.name} ({element.symbol}, Z={element.z})</strong>?
            </p>
            <OrbitalBoxes
              coreLabel={element.coreLabel}
              subshells={swipe.displaySubshells}
              readOnly
              showMlLabels={level === 3}
            />
          </div>
        ) : null}
      </div>

      {/* Anti-Rate-Check when user swiped Left / Falsch on an erroneous card */}
      {awaitingViolation && !disabled ? (
        <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/40 px-2.5 py-2">
          <p className="text-[11px] font-bold text-amber-900 dark:text-amber-200 mb-1.5">
            Gut erkannt! Welche Regel wurde genau verletzt?
          </p>
          <div className="flex flex-col gap-1">
            {swipe.violationChoices.map((choice) => (
              <button
                key={choice.category}
                type="button"
                onClick={() => {
                  haptics.tap();
                  setAwaitingViolation(false);
                  onDecide(false, choice.category);
                }}
                className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131c31] text-left text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-[#4f46e5] active:scale-[0.99] transition-all"
              >
                {choice.label}
              </button>
            ))}
          </div>
        </div>
      ) : !disabled ? (
        /* Explicit one-handed Falsch / Richtig tap buttons (mirroring Left/Right swipe) */
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => handleDecision(false)}
            className="min-h-[44px] rounded-xl border-2 border-rose-200 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 font-bold text-sm flex items-center justify-center gap-1.5 active:scale-[0.97] transition-transform"
          >
            <X className="w-4 h-4" />
            ← Falsch
          </button>
          <button
            type="button"
            onClick={() => handleDecision(true)}
            className="min-h-[44px] rounded-xl border-2 border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-bold text-sm flex items-center justify-center gap-1.5 active:scale-[0.97] transition-transform"
          >
            <Check className="w-4 h-4" />
            Richtig →
          </button>
        </div>
      ) : null}
    </div>
  );
};
