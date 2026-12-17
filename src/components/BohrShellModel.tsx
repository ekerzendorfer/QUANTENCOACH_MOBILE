import React from 'react';
import { Minus, Plus } from 'lucide-react';
import { hapticTap } from '../utils/haptics';

interface BohrShellModelProps {
  symbol: string;
  z: number;
  shellCount: number;
  shells: number[];
  disabled?: boolean;
  onChange: (nextShells: number[]) => void;
}

const SHELL_NAMES = ['K', 'L', 'M', 'N'];
const SHELL_MAX = [2, 8, 8, 2]; // Stufe 1 covers Z=1..20 (K=2, L=8, M=8, N=2)

export const BohrShellModel: React.FC<BohrShellModelProps> = ({
  symbol,
  z,
  shellCount,
  shells,
  disabled = false,
  onChange,
}) => {
  const totalPlaced = shells.reduce((a, b) => a + b, 0);

  const adjustShell = (idx: number, delta: number) => {
    if (disabled) return;
    const next = [...shells];
    const nextVal = Math.max(0, Math.min(SHELL_MAX[idx] ?? 8, (next[idx] ?? 0) + delta));
    if (nextVal === next[idx]) return;
    hapticTap();
    next[idx] = nextVal;
    onChange(next);
  };

  // Concentric SVG visualization
  const radii = [24, 40, 56, 72];

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2.5 no-select">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
          Schalenmodell ({symbol}, Z = {z})
        </span>
        <span
          className={`text-xs font-mono font-bold tabular-nums ${
            totalPlaced === z
              ? 'text-teal-600 dark:text-teal-400'
              : 'text-indigo-600 dark:text-indigo-400'
          }`}
        >
          {totalPlaced} / {z} e⁻
        </span>
      </div>

      <div className="flex items-center gap-3">
        {/* Compact SVG Bohr Rings */}
        <svg viewBox="0 0 168 168" className="w-[132px] h-[132px] shrink-0 mx-auto">
          {Array.from({ length: shellCount }).map((_, idx) => {
            const r = radii[idx];
            const count = shells[idx] ?? 0;
            const isOuter = idx === shellCount - 1;
            return (
              <g key={idx}>
                <circle
                  cx={84}
                  cy={84}
                  r={r}
                  fill="none"
                  className={
                    isOuter
                      ? 'stroke-indigo-400 dark:stroke-indigo-500'
                      : 'stroke-slate-300 dark:stroke-slate-700'
                  }
                  strokeWidth={isOuter ? 1.8 : 1.3}
                />
                {Array.from({ length: count }).map((__, ei) => {
                  const angle = -Math.PI / 2 + (ei * 2 * Math.PI) / Math.max(1, count);
                  const ex = 84 + r * Math.cos(angle);
                  const ey = 84 + r * Math.sin(angle);
                  return (
                    <circle
                      key={ei}
                      cx={ex}
                      cy={ey}
                      r={4.2}
                      className={isOuter ? 'fill-indigo-600 dark:fill-indigo-400' : 'fill-teal-600 dark:fill-teal-400'}
                    />
                  );
                })}
              </g>
            );
          })}
          {/* Nucleus */}
          <circle cx={84} cy={84} r={14} className="fill-indigo-600 dark:fill-indigo-500" />
          <text
            x={84}
            y={84.5}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={10}
            fontWeight={800}
            fill="#ffffff"
          >
            {symbol}
          </text>
        </svg>

        {/* Tactile +/- Controls per Shell */}
        <div className="flex-1 space-y-1.5">
          {Array.from({ length: shellCount }).map((_, idx) => {
            const val = shells[idx] ?? 0;
            const max = SHELL_MAX[idx] ?? 8;
            return (
              <div
                key={idx}
                className="flex items-center justify-between gap-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 px-2 py-1"
              >
                <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200 w-10">
                  {SHELL_NAMES[idx]}
                  <span className="text-[10px] font-mono text-slate-400 ml-0.5">/{max}</span>
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={disabled || val <= 0}
                    onClick={() => adjustShell(idx, -1)}
                    aria-label={`${SHELL_NAMES[idx]}-Schale verringern`}
                    className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-700 dark:text-slate-200 disabled:opacity-35 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-5 text-center font-mono text-sm font-extrabold text-indigo-600 dark:text-indigo-400 tabular-nums">
                    {val}
                  </span>
                  <button
                    type="button"
                    disabled={disabled || val >= max}
                    onClick={() => adjustShell(idx, 1)}
                    aria-label={`${SHELL_NAMES[idx]}-Schale erhöhen`}
                    className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-700 dark:text-slate-200 disabled:opacity-35 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
