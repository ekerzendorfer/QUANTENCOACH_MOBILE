import React from 'react';
import { BlockType, DifficultyLevel, ElementData } from '../types/chemistry';
import { haptics } from '../utils/haptics';

interface MiniPSEProps {
  elements: ElementData[];
  activeElement?: ElementData | null;
  level: DifficultyLevel;
  /** 'highlight' shows active element lit up; 'select' lets user tap a cell to guess */
  mode?: 'highlight' | 'select';
  /** Show '?' instead of symbol on the highlighted cell */
  hideActiveSymbol?: boolean;
  /** Selected symbol in interactive 'select' mode */
  selectedSymbol?: string | null;
  /** Reveal correct symbol after checking in 'select' mode */
  revealedSymbol?: string | null;
  /** Force main-group or d-block band view */
  forceVariant?: 'main' | 'dblock';
  onSelectElement?: (el: ElementData) => void;
}

const ROMAN_HG = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
const D_SUPERSCRIPTS = ['d¹', 'd²', 'd³', 'd⁴', 'd⁵', 'd⁶', 'd⁷', 'd⁸', 'd⁹', 'd¹⁰'];

export function getBlockAccent(block: BlockType) {
  if (block === 's') {
    return {
      bg: 'bg-[#4f46e5]',
      softBg: 'bg-indigo-50 dark:bg-indigo-950/60',
      border: 'border-[#4f46e5]',
      text: 'text-[#4f46e5] dark:text-indigo-400',
      ring: 'ring-indigo-400/50',
      hex: '#4f46e5',
    };
  }
  if (block === 'p') {
    return {
      bg: 'bg-[#0d9488]',
      softBg: 'bg-teal-50 dark:bg-teal-950/60',
      border: 'border-[#0d9488]',
      text: 'text-[#0d9488] dark:text-teal-400',
      ring: 'ring-teal-400/50',
      hex: '#0d9488',
    };
  }
  return {
    bg: 'bg-[#d97706]',
    softBg: 'bg-amber-50 dark:bg-amber-950/60',
    border: 'border-[#d97706]',
    text: 'text-[#d97706] dark:text-amber-400',
    ring: 'ring-amber-400/50',
    hex: '#d97706',
  };
}

export const MiniPSE: React.FC<MiniPSEProps> = ({
  elements,
  activeElement,
  level,
  mode = 'highlight',
  hideActiveSymbol = false,
  selectedSymbol = null,
  revealedSymbol = null,
  forceVariant,
  onSelectElement,
}) => {
  const showDBlock =
    forceVariant === 'dblock' ||
    (forceVariant !== 'main' && level >= 2 && activeElement?.block === 'd');

  // === VIEW B: Compact 1-row 4th-period band for d-block (Z=21..30) ===
  if (showDBlock) {
    const s4 = elements.filter((e) => e.z === 19 || e.z === 20);
    const d3 = elements.filter((e) => e.z >= 21 && e.z <= 30);

    return (
      <div className="no-select w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131c31] px-2 py-2">
        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1.5 px-0.5">
          <span className="font-medium">4. Periode · Nebengruppen (3d-Block)</span>
          <span className="font-mono tabular-nums">
            <span className="text-[#4f46e5] dark:text-indigo-400 font-semibold">4s</span>
            <span className="mx-1 text-slate-300 dark:text-slate-600">/</span>
            <span className="text-[#d97706] dark:text-amber-400 font-semibold">3d¹–3d¹⁰</span>
          </span>
        </div>

        <div className="grid grid-cols-12 gap-1 items-end">
          {s4.map((el, idx) => {
            const isSelected = mode === 'select' && selectedSymbol === el.symbol;
            const isRevealed = mode === 'select' && revealedSymbol === el.symbol;
            const isActive = mode === 'highlight' && activeElement?.symbol === el.symbol;
            return (
              <div key={el.symbol} className="flex flex-col items-center">
                <span className="text-[9px] font-mono text-[#4f46e5] dark:text-indigo-400 leading-none mb-0.5">
                  4s{idx === 0 ? '¹' : '²'}
                </span>
                <button
                  type="button"
                  disabled={mode !== 'select'}
                  onClick={() => {
                    if (mode === 'select' && onSelectElement) {
                      haptics.tap();
                      onSelectElement(el);
                    }
                  }}
                  className={`w-full h-9 rounded-md border text-[11px] font-bold flex flex-col items-center justify-center leading-tight transition-all ${
                    isActive || isSelected
                      ? 'bg-[#4f46e5] border-[#4f46e5] text-white shadow-sm scale-[1.04]'
                      : isRevealed
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-indigo-50/70 dark:bg-indigo-950/30 border-indigo-200/80 dark:border-indigo-900/60 text-indigo-800 dark:text-indigo-300'
                  } ${mode === 'select' ? 'cursor-pointer active:scale-95' : 'cursor-default'}`}
                >
                  <span>{isActive && hideActiveSymbol ? '?' : el.symbol}</span>
                  <span className="text-[8px] font-mono opacity-75">{el.z}</span>
                </button>
              </div>
            );
          })}

          {d3.map((el, idx) => {
            const isActive = mode === 'highlight' && activeElement?.symbol === el.symbol;
            const isSelected = mode === 'select' && selectedSymbol === el.symbol;
            const isRevealed = mode === 'select' && revealedSymbol === el.symbol;
            const isWrongSelected = isSelected && revealedSymbol && revealedSymbol !== el.symbol;

            return (
              <div key={el.symbol} className="flex flex-col items-center">
                <span
                  className={`text-[9px] font-mono leading-none mb-0.5 ${
                    isActive || isSelected
                      ? 'text-[#d97706] dark:text-amber-400 font-bold'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {D_SUPERSCRIPTS[idx]}
                </span>
                <button
                  type="button"
                  disabled={mode !== 'select'}
                  onClick={() => {
                    if (mode === 'select' && onSelectElement) {
                      haptics.tap();
                      onSelectElement(el);
                    }
                  }}
                  className={`w-full h-9 rounded-md border text-[11px] font-bold flex flex-col items-center justify-center leading-tight transition-all ${
                    isWrongSelected
                      ? 'bg-rose-600 border-rose-600 text-white'
                      : isRevealed
                        ? 'bg-emerald-600 border-emerald-600 text-white ring-2 ring-emerald-300'
                        : isActive || isSelected
                          ? 'bg-[#d97706] border-[#d97706] text-white shadow-sm scale-[1.06] ring-2 ring-amber-300/60'
                          : 'bg-amber-50/60 dark:bg-amber-950/25 border-amber-200/80 dark:border-amber-900/50 text-slate-700 dark:text-slate-200 hover:border-amber-400'
                  } ${mode === 'select' ? 'cursor-pointer active:scale-95' : 'cursor-default'}`}
                >
                  <span>{isActive && hideActiveSymbol ? '?' : el.symbol}</span>
                  <span className="text-[8px] font-mono opacity-75">{el.z}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // === VIEW A: Compact 8-Column Main-Group Mini-PSE (Periods 1-4, HG I-VIII) ===
  const periods = [1, 2, 3, 4];
  const cellLookup = new Map<string, ElementData>();
  elements.forEach((el) => {
    if (el.mainGroup !== null && el.period <= 4) {
      // In Level 1, only show level 1 elements (Z=1..20; so period 4 has K, Ca only)
      if (level === 1 && el.level > 1) return;
      cellLookup.set(`${el.period}-${el.mainGroup}`, el);
    }
  });

  const activePeriod = mode === 'highlight' ? activeElement?.period : null;
  const activeHG = mode === 'highlight' ? activeElement?.mainGroup : null;

  return (
    <div className="no-select w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131c31] px-2 py-1.5">
      {/* Header row: Roman Main Groups */}
      <div className="grid grid-cols-[18px_repeat(8,minmax(0,1fr))] gap-0.5 items-center mb-0.5">
        <span className="text-[9px] font-mono text-slate-400 text-center">P</span>
        {ROMAN_HG.map((roman, idx) => {
          const mg = idx + 1;
          const isLit = activeHG === mg;
          const isS = mg <= 2;
          return (
            <div
              key={roman}
              className={`text-center text-[10px] font-bold leading-tight rounded py-0.5 transition-colors ${
                isLit
                  ? isS
                    ? 'bg-indigo-100 dark:bg-indigo-950 text-[#4f46e5] dark:text-indigo-300'
                    : 'bg-teal-100 dark:bg-teal-950 text-[#0d9488] dark:text-teal-300'
                  : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              {roman}
            </div>
          );
        })}
      </div>

      {/* Period rows 1..4 */}
      <div className="flex flex-col gap-0.5">
        {periods.map((p) => {
          const isPeriodLit = activePeriod === p;
          return (
            <div key={p} className="grid grid-cols-[18px_repeat(8,minmax(0,1fr))] gap-0.5 items-center">
              <div
                className={`text-center text-[10px] font-mono font-bold rounded py-0.5 ${
                  isPeriodLit
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                {p}
              </div>

              {[1, 2, 3, 4, 5, 6, 7, 8].map((mg) => {
                const el = cellLookup.get(`${p}-${mg}`);
                if (!el) {
                  return <div key={`${p}-${mg}`} className="h-[21px]" />;
                }

                const accent = getBlockAccent(el.block);
                const isActive = mode === 'highlight' && activeElement?.symbol === el.symbol;
                const isSelected = mode === 'select' && selectedSymbol === el.symbol;
                const isRevealed = mode === 'select' && revealedSymbol === el.symbol;
                const isWrongSelected = isSelected && revealedSymbol && revealedSymbol !== el.symbol;

                let cellStyle =
                  el.block === 's'
                    ? 'bg-indigo-50/75 dark:bg-indigo-950/35 border-indigo-200/70 dark:border-indigo-900/60 text-slate-700 dark:text-slate-200'
                    : 'bg-teal-50/75 dark:bg-teal-950/35 border-teal-200/70 dark:border-teal-900/60 text-slate-700 dark:text-slate-200';

                if (isWrongSelected) {
                  cellStyle = 'bg-rose-600 border-rose-600 text-white font-bold';
                } else if (isRevealed) {
                  cellStyle = 'bg-emerald-600 border-emerald-600 text-white font-bold ring-1 ring-emerald-300';
                } else if (isActive || isSelected) {
                  cellStyle = `${accent.bg} ${accent.border} text-white font-extrabold shadow-sm ring-1 ${accent.ring} scale-[1.04] z-10`;
                }

                return (
                  <button
                    key={el.symbol}
                    type="button"
                    disabled={mode !== 'select'}
                    onClick={() => {
                      if (mode === 'select' && onSelectElement) {
                        haptics.tap();
                        onSelectElement(el);
                      }
                    }}
                    aria-label={`${el.name} (${el.symbol})`}
                    className={`h-[21px] rounded-[5px] border text-[11px] font-semibold flex items-center justify-center transition-all ${cellStyle} ${
                      mode === 'select' ? 'cursor-pointer active:scale-95 hover:brightness-95' : 'cursor-default'
                    }`}
                  >
                    {isActive && hideActiveSymbol ? '?' : el.symbol}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
};
