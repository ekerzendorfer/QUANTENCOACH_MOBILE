import React from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { SHELL_MAX_LEVEL1, SHELL_NAMES } from '../engine/quantumEngine';
import { haptics } from '../utils/haptics';

interface BohrShellModelProps {
  shells: number[];
  symbol?: string;
  readOnly?: boolean;
  compact?: boolean;
  extraCompact?: boolean;
  onChange?: (nextShells: number[]) => void;
}

const RADII = [32, 52, 72, 92];

export const BohrShellModel: React.FC<BohrShellModelProps> = ({
  shells,
  symbol = '?',
  readOnly = false,
  compact = false,
  extraCompact = false,
  onChange,
}) => {
  const normalized = [shells[0] ?? 0, shells[1] ?? 0, shells[2] ?? 0, shells[3] ?? 0];
  let outerIdx = -1;
  for (let i = normalized.length - 1; i >= 0; i--) {
    if (normalized[i] > 0) {
      outerIdx = i;
      break;
    }
  }
  const totalElectrons = normalized.reduce((a, b) => a + b, 0);

  const adjustShell = (idx: number, delta: number) => {
    if (readOnly || !onChange) return;
    const next = [...normalized];
    const maxCap = SHELL_MAX_LEVEL1[idx];
    const updated = Math.max(0, Math.min(maxCap, next[idx] + delta));
    if (updated === next[idx]) return;
    next[idx] = updated;
    haptics.tap();
    onChange(next);
  };

  const resetAll = () => {
    if (readOnly || !onChange) return;
    haptics.tap();
    onChange([0, 0, 0, 0]);
  };

  return (
    <div className="no-select w-full flex flex-col items-center">
      {/* SVG Atom Ring Canvas */}
      <div
        className={`relative flex items-center justify-center ${
          extraCompact
            ? 'w-[140px] h-[140px]'
            : compact
              ? 'w-[172px] h-[172px]'
              : 'w-[206px] h-[206px]'
        }`}
      >
        <svg viewBox="0 0 220 220" className="w-full h-full overflow-visible">
          {/* Interactive rings from outermost to innermost so hit targets layer properly */}
          {[3, 2, 1, 0].map((idx) => {
            const r = RADII[idx];
            const count = normalized[idx];
            const isOuter = idx === outerIdx;
            const isEmpty = count === 0;
            const ringColor = isOuter
              ? '#4f46e5'
              : count > 0
                ? '#0d9488'
                : '#cbd5e1';

            return (
              <g key={SHELL_NAMES[idx]}>
                {/* Wide invisible tap band for one-handed ring tapping */}
                {!readOnly && (
                  <circle
                    cx="110"
                    cy="110"
                    r={r}
                    fill="none"
                    stroke="transparent"
                    strokeWidth="16"
                    className="cursor-pointer"
                    onClick={() => adjustShell(idx, 1)}
                  />
                )}
                <circle
                  cx="110"
                  cy="110"
                  r={r}
                  fill="none"
                  stroke={ringColor}
                  strokeWidth={isOuter ? 2.4 : 1.4}
                  strokeDasharray={isEmpty ? '4 4' : undefined}
                  className={`transition-all duration-150 ${isEmpty ? 'dark:stroke-slate-700' : ''} ${
                    !readOnly ? 'pointer-events-none' : ''
                  }`}
                />

                {/* Shell Letter Label at top-right */}
                <text
                  x={110 + r * 0.72}
                  y={110 - r * 0.72}
                  fontSize="9"
                  fontWeight="700"
                  textAnchor="middle"
                  className={`pointer-events-none font-mono ${
                    isOuter
                      ? 'fill-[#4f46e5] dark:fill-indigo-400'
                      : 'fill-slate-400 dark:fill-slate-500'
                  }`}
                >
                  {SHELL_NAMES[idx]}
                </text>

                {/* Electron Dots */}
                {Array.from({ length: count }).map((_, eIdx) => {
                  const angle = (eIdx / Math.max(count, 1)) * Math.PI * 2 - Math.PI / 2;
                  const ex = 110 + Math.cos(angle) * r;
                  const ey = 110 + Math.sin(angle) * r;
                  return (
                    <circle
                      key={eIdx}
                      cx={ex}
                      cy={ey}
                      r={isOuter ? 5.2 : 4.2}
                      className={`pointer-events-none transition-all duration-150 ${
                        isOuter
                          ? 'fill-[#4f46e5] stroke-white dark:stroke-slate-900'
                          : 'fill-[#0d9488] stroke-white dark:stroke-slate-900'
                      }`}
                      strokeWidth="1.5"
                    />
                  );
                })}
              </g>
            );
          })}

          {/* Nucleus */}
          <circle
            cx="110"
            cy="110"
            r="17"
            className="fill-slate-900 dark:fill-slate-100"
          />
          <text
            x="110"
            y="114.5"
            textAnchor="middle"
            fontSize="12"
            fontWeight="800"
            className="fill-white dark:fill-slate-900"
          >
            {symbol}
          </text>
        </svg>
      </div>

      {/* Read-only shell notation */}
      {readOnly && (
        <div className="mt-1 flex items-center gap-2 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
          {normalized.map((cnt, idx) =>
            cnt > 0 ? (
              <span
                key={SHELL_NAMES[idx]}
                className={idx === outerIdx ? 'font-bold text-[#4f46e5] dark:text-indigo-400' : ''}
              >
                {SHELL_NAMES[idx]}:{cnt}
              </span>
            ) : null
          )}
          <span className="text-slate-300 dark:text-slate-600">·</span>
          <span className="font-semibold">Σ {totalElectrons} e⁻</span>
        </div>
      )}

      {/* Interactive +/- Steppers per Shell */}
      {!readOnly && (
        <div className="w-full mt-1.5">
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1 px-0.5">
            <span>
              Tippe Ring oder <strong className="text-slate-700 dark:text-slate-200">+/−</strong>
            </span>
            <div className="flex items-center gap-2">
              <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-200">
                Σ {totalElectrons} e⁻
                {outerIdx >= 0 ? ` · ${normalized[outerIdx]} Valenz-e⁻` : ''}
              </span>
              {totalElectrons > 0 && (
                <button
                  type="button"
                  onClick={resetAll}
                  className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  aria-label="Alle Schalen leeren"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {SHELL_NAMES.map((name, idx) => {
              const count = normalized[idx];
              const isOuter = idx === outerIdx;
              const maxCap = SHELL_MAX_LEVEL1[idx];
              return (
                <div
                  key={name}
                  className={`rounded-xl border px-1.5 py-1.5 flex flex-col items-center transition-colors ${
                    isOuter
                      ? 'border-[#4f46e5] bg-indigo-50/70 dark:bg-indigo-950/40'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131c31]'
                  }`}
                >
                  <div className="flex items-baseline gap-1">
                    <span className={`text-xs font-bold ${isOuter ? 'text-[#4f46e5] dark:text-indigo-400' : 'text-slate-600 dark:text-slate-300'}`}>
                      {name}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">/{maxCap}</span>
                  </div>
                  <div className="flex items-center justify-between w-full mt-1 gap-0.5">
                    <button
                      type="button"
                      onClick={() => adjustShell(idx, -1)}
                      disabled={count === 0}
                      aria-label={`${name}-Schale minus 1`}
                      className="w-7 h-7 rounded-lg flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-30 active:scale-90 transition-transform"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-sm font-mono font-bold tabular-nums min-w-[16px] text-center">
                      {count}
                    </span>
                    <button
                      type="button"
                      onClick={() => adjustShell(idx, 1)}
                      disabled={count >= maxCap}
                      aria-label={`${name}-Schale plus 1`}
                      className="w-7 h-7 rounded-lg flex items-center justify-center bg-[#4f46e5] text-white disabled:opacity-30 active:scale-90 transition-transform"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
