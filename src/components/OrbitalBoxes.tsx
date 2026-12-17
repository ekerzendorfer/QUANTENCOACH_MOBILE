import React, { useRef, useState } from 'react';
import { Atom } from 'lucide-react';
import { parseSubshell } from '../engine/quantumEngine';
import { OrbitalPreviewPopover } from './OrbitalPreviewPopover';
import { hapticTap } from '../utils/haptics';
import type { BlockType } from '../types/quantum';

interface OrbitalBoxesProps {
  coreLabel: string;
  boxes: Record<string, number[]>;
  disabled?: boolean;
  enableShapePreview?: boolean;
  onChange?: (next: Record<string, number[]>) => void;
}

const BLOCK_STYLES: Record<
  BlockType,
  { label: string; border: string; activeBg: string; glow: string }
> = {
  s: {
    label: 'text-indigo-700 dark:text-indigo-300',
    border: 'border-indigo-300 dark:border-indigo-700',
    activeBg: 'bg-indigo-50/70 dark:bg-indigo-950/40',
    glow: 'ring-2 ring-indigo-400/80 dark:ring-indigo-500/80',
  },
  p: {
    label: 'text-teal-700 dark:text-teal-300',
    border: 'border-teal-300 dark:border-teal-700',
    activeBg: 'bg-teal-50/70 dark:bg-teal-950/40',
    glow: 'ring-2 ring-teal-400/80 dark:ring-teal-500/80',
  },
  d: {
    label: 'text-amber-700 dark:text-amber-300',
    border: 'border-amber-300 dark:border-amber-700',
    activeBg: 'bg-amber-50/70 dark:bg-amber-950/40',
    glow: 'ring-2 ring-amber-400/80 dark:ring-amber-500/80',
  },
};

export const OrbitalBoxes: React.FC<OrbitalBoxesProps> = ({
  coreLabel,
  boxes,
  disabled = false,
  enableShapePreview = true,
  onChange,
}) => {
  const [shapeMode, setShapeMode] = useState(false);
  const [emptyNotice, setEmptyNotice] = useState(false);
  const [previewTarget, setPreviewTarget] = useState<{
    subshell: string;
    block: BlockType;
    boxIndex: number;
    electrons: number;
  } | null>(null);

  const longPressTimerRef = useRef<number | null>(null);
  const longPressFiredRef = useRef(false);

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const openPreview = (sub: string, block: BlockType, idx: number, count: number) => {
    if (count <= 0) {
      setEmptyNotice(true);
      window.setTimeout(() => setEmptyNotice(false), 1500);
      return;
    }
    hapticTap();
    setPreviewTarget({ subshell: sub, block, boxIndex: idx, electrons: count });
  };

  const handleBoxPointerDown = (
    sub: string,
    block: BlockType,
    idx: number,
    count: number
  ) => {
    longPressFiredRef.current = false;
    if (!enableShapePreview || shapeMode || count <= 0) return;
    clearLongPress();
    longPressTimerRef.current = window.setTimeout(() => {
      longPressFiredRef.current = true;
      openPreview(sub, block, idx, count);
    }, 450);
  };

  const handleBoxClick = (sub: string, block: BlockType, idx: number, count: number) => {
    clearLongPress();
    if (longPressFiredRef.current) {
      longPressFiredRef.current = false;
      return;
    }

    if (enableShapePreview && shapeMode) {
      openPreview(sub, block, idx, count);
      return;
    }

    if (disabled || !onChange) return;
    hapticTap();
    const nextCount = count === 0 ? 1 : count === 1 ? 2 : 0;
    const nextRow = [...(boxes[sub] ?? [])];
    nextRow[idx] = nextCount;
    onChange({ ...boxes, [sub]: nextRow });
  };

  const totalElectrons = Object.values(boxes)
    .flat()
    .reduce((a, b) => a + b, 0);

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2.5 no-select">
      {/* Header row with noble gas core + Orbitalform toggle */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {coreLabel && (
            <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono text-xs font-extrabold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
              {coreLabel}
            </span>
          )}
          <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400 tabular-nums">
            {totalElectrons} Valenz-e⁻
          </span>
        </div>

        {enableShapePreview && (
          <button
            type="button"
            aria-pressed={shapeMode}
            onClick={() => {
              hapticTap();
              setShapeMode((v) => !v);
            }}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
              shapeMode
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
            }`}
          >
            <Atom className="w-3.5 h-3.5" />
            <span>Orbitalform</span>
          </button>
        )}
      </div>

      {/* Subshell Rows */}
      <div className="flex flex-wrap items-end justify-center gap-x-3 gap-y-2.5 pt-0.5">
        {Object.entries(boxes).map(([sub, row]) => {
          const info = parseSubshell(sub);
          const style = BLOCK_STYLES[info.type];
          const count = row.reduce((a, b) => a + b, 0);

          return (
            <div key={sub} className="flex flex-col items-center gap-1">
              <div className={`text-xs font-mono font-extrabold ${style.label}`}>
                {sub}
                <sup className="text-[10px]">{count}</sup>
              </div>
              <div className="flex items-center gap-1">
                {row.map((val, idx) => {
                  const occupied = val > 0;
                  return (
                    <button
                      key={`${sub}_${idx}`}
                      type="button"
                      onPointerDown={() => handleBoxPointerDown(sub, info.type, idx, val)}
                      onPointerUp={clearLongPress}
                      onPointerLeave={clearLongPress}
                      onPointerCancel={clearLongPress}
                      onClick={() => handleBoxClick(sub, info.type, idx, val)}
                      aria-label={`${sub} Kästchen ${idx + 1}: ${val} Elektronen`}
                      className={`w-11 h-11 sm:w-12 sm:h-12 rounded-xl border-2 flex items-center justify-center font-mono text-lg font-extrabold transition active:scale-95 cursor-pointer ${
                        occupied ? `${style.border} ${style.activeBg}` : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50'
                      } ${shapeMode && occupied ? style.glow : ''}`}
                    >
                      {val === 1 && (
                        <span className={style.label}>↑</span>
                      )}
                      {val === 2 && (
                        <span className={style.label}>↑↓</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Subtle footer helper */}
      <div className="text-center text-[11px] text-slate-400 dark:text-slate-500 min-h-[16px]">
        {emptyNotice ? (
          <span className="font-bold text-amber-600 dark:text-amber-400">
            Erst besetzen, um die Orbitalform anzusehen!
          </span>
        ) : shapeMode ? (
          <span className="font-semibold text-indigo-600 dark:text-indigo-400">
            Tippe ein besetztes Kästchen für die 3D-Orbitalform
          </span>
        ) : !disabled ? (
          <span>Tippen: leer → ↑ → ↑↓ · Gedrückt halten: Orbitalform</span>
        ) : null}
      </div>

      {previewTarget && (
        <OrbitalPreviewPopover
          subshell={previewTarget.subshell}
          block={previewTarget.block}
          boxIndex={previewTarget.boxIndex}
          electrons={previewTarget.electrons}
          onClose={() => setPreviewTarget(null)}
        />
      )}
    </div>
  );
};
