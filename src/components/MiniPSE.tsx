import React, { useMemo } from 'react';
import type { BlockType, ElementEntry, LevelId } from '../types/quantum';

interface MiniPSEProps {
  elements: ElementEntry[];
  level: LevelId;
  activeElement?: ElementEntry | null;
  compact?: boolean;
}

const ROMAN_HG = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];

function blockTileStyle(block: BlockType, active: boolean, muted: boolean): string {
  if (active) {
    if (block === 's')
      return 'bg-indigo-600 text-white border-indigo-700 ring-2 ring-indigo-400/70 scale-[1.06] z-10 shadow-xs';
    if (block === 'p')
      return 'bg-teal-600 text-white border-teal-700 ring-2 ring-teal-400/70 scale-[1.06] z-10 shadow-xs';
    return 'bg-amber-600 text-white border-amber-700 ring-2 ring-amber-400/70 scale-[1.06] z-10 shadow-xs';
  }
  if (muted) {
    return 'bg-slate-100/70 dark:bg-slate-800/40 text-slate-400 dark:text-slate-500 border-slate-200/70 dark:border-slate-800/70 border-dashed';
  }
  if (block === 's')
    return 'bg-indigo-50/75 dark:bg-indigo-950/35 text-indigo-900 dark:text-indigo-200 border-indigo-200/80 dark:border-indigo-900/60';
  if (block === 'p')
    return 'bg-teal-50/75 dark:bg-teal-950/35 text-teal-900 dark:text-teal-200 border-teal-200/80 dark:border-teal-900/60';
  return 'bg-amber-50/75 dark:bg-amber-950/35 text-amber-900 dark:text-amber-200 border-amber-200/80 dark:border-amber-900/60';
}

export const MiniPSE: React.FC<MiniPSEProps> = ({
  elements,
  level,
  activeElement,
  compact = false,
}) => {
  const showDBand = activeElement?.block === 'd';
  const dBandPeriod = activeElement?.period === 5 ? 5 : 4;

  // d-Block Band: Period 4 (K, Ca + Sc..Zn) or Period 5 (Rb, Sr + Y..Cd)
  const dBandData = useMemo(() => {
    if (!showDBand) return null;
    const sEls = elements
      .filter((e) => e.period === dBandPeriod && e.block === 's')
      .sort((a, b) => a.z - b.z);
    const dEls = elements
      .filter((e) => e.period === dBandPeriod && e.block === 'd')
      .sort((a, b) => a.z - b.z);
    const sLabel = dBandPeriod === 5 ? '5s' : '4s';
    const dLabel = dBandPeriod === 5 ? '4d' : '3d';
    return { sEls, dEls, sLabel, dLabel };
  }, [elements, showDBand, dBandPeriod]);

  // Main-Group Grid: Level 1 -> Periods 1..4 (Z=1..20), Level 2 & 3 -> Periods 1..5 (incl. Rb..Xe)
  const mainGridRows = useMemo(() => {
    if (showDBand) return [];
    const maxPeriod = level === 1 ? 4 : 5;
    const rows: { period: number; cells: (ElementEntry | null)[] }[] = [];

    for (let p = 1; p <= maxPeriod; p++) {
      const cells: (ElementEntry | null)[] = Array(8).fill(null);
      for (const el of elements) {
        if (el.period !== p || el.mainGroup === null) continue;
        if (level === 1 && el.z > 20) continue;
        cells[el.mainGroup - 1] = el;
      }
      rows.push({ period: p, cells });
    }
    return rows;
  }, [elements, level, showDBand]);

  const dSuper = ['¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹', '¹⁰'];

  if (showDBand && dBandData) {
    const title =
      dBandPeriod === 5
        ? '5. Periode · Nebengruppen (4d-Block)'
        : '4. Periode · Nebengruppen (3d-Block)';

    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-2 no-select">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-400">
            {title}
          </span>
          <div className="flex items-center gap-2 text-[9px] font-bold">
            <span className="text-indigo-600 dark:text-indigo-400">s-Block</span>
            <span className="text-amber-600 dark:text-amber-400">d-Block</span>
          </div>
        </div>

        {/* 2 s-block + 10 d-block = 12 compact columns */}
        <div className="grid grid-cols-12 gap-0.5 sm:gap-1">
          {dBandData.sEls.map((el, idx) => {
            const isActive = activeElement?.z === el.z;
            return (
              <div key={el.z} className="flex flex-col items-center">
                <span className="text-[8px] font-mono font-bold text-indigo-500 dark:text-indigo-400 leading-none mb-0.5">
                  {dBandData.sLabel}
                  {idx === 0 ? '¹' : '²'}
                </span>
                <div
                  className={`w-full ${
                    compact ? 'h-7' : 'h-8'
                  } rounded-md border flex flex-col items-center justify-center transition ${blockTileStyle(
                    's',
                    isActive,
                    false
                  )}`}
                >
                  <span className="text-[10px] sm:text-[11px] font-extrabold leading-none">
                    {el.symbol}
                  </span>
                  {!compact && (
                    <span className="text-[7px] font-mono opacity-75 leading-none mt-0.5">
                      {el.z}
                    </span>
                  )}
                </div>
              </div>
            );
          })}

          {dBandData.dEls.map((el, idx) => {
            const isActive = activeElement?.z === el.z;
            const isOrientationOnly = el.quizEnabled === false;
            return (
              <div key={el.z} className="flex flex-col items-center">
                <span className="text-[8px] font-mono font-bold text-amber-600 dark:text-amber-400 leading-none mb-0.5">
                  {dBandData.dLabel}
                  {dSuper[idx]}
                </span>
                <div
                  className={`w-full ${
                    compact ? 'h-7' : 'h-8'
                  } rounded-md border flex flex-col items-center justify-center transition ${blockTileStyle(
                    'd',
                    isActive,
                    isOrientationOnly
                  )}`}
                >
                  <span className="text-[10px] sm:text-[11px] font-extrabold leading-none">
                    {el.symbol}
                  </span>
                  {!compact && (
                    <span className="text-[7px] font-mono opacity-75 leading-none mt-0.5">
                      {el.z}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Main-Group 8-column Mini-PSE
  const rowHeightClass = compact
    ? level === 1
      ? 'h-5'
      : 'h-[19px]'
    : level === 1
      ? 'h-6'
      : 'h-[22px]';

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1.5 no-select">
      <div className="flex items-center justify-between mb-1">
        <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Mini-PSE · Hauptgruppen ({level === 1 ? 'P1–4' : 'P1–5'})
        </span>
        <div className="flex items-center gap-2 text-[9px] font-bold">
          <span className="text-indigo-600 dark:text-indigo-400">s-Block</span>
          <span className="text-teal-600 dark:text-teal-400">p-Block</span>
        </div>
      </div>

      {/* Column headers I..VIII */}
      <div className="grid grid-cols-[14px_repeat(8,minmax(0,1fr))] gap-0.5 items-center mb-0.5">
        <span />
        {ROMAN_HG.map((rom, idx) => (
          <span
            key={rom}
            className={`text-center text-[8px] font-extrabold ${
              idx < 2
                ? 'text-indigo-500 dark:text-indigo-400'
                : 'text-teal-600 dark:text-teal-400'
            }`}
          >
            {rom}
          </span>
        ))}
      </div>

      <div className="space-y-0.5">
        {mainGridRows.map(({ period, cells }) => (
          <div
            key={period}
            className="grid grid-cols-[14px_repeat(8,minmax(0,1fr))] gap-0.5 items-center"
          >
            <span className="text-[9px] font-mono font-bold text-slate-400 dark:text-slate-500 text-center">
              {period}
            </span>
            {cells.map((el, colIdx) => {
              if (!el) {
                return <div key={`e_${period}_${colIdx}`} className={rowHeightClass} />;
              }
              const isActive = activeElement?.z === el.z;
              return (
                <div
                  key={el.z}
                  className={`${rowHeightClass} rounded-sm border flex items-center justify-center transition ${blockTileStyle(
                    el.block,
                    isActive,
                    false
                  )}`}
                >
                  <span className="text-[10px] font-extrabold leading-none">{el.symbol}</span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};
