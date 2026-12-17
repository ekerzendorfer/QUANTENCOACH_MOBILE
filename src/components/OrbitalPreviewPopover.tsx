import React from 'react';
import { X } from 'lucide-react';
import { getOrbitalMeta, OrbitalShapeSVG } from './OrbitalShapeSVG';
import type { BlockType } from '../types/quantum';

interface OrbitalPreviewPopoverProps {
  subshell: string;
  block: BlockType;
  boxIndex: number;
  electrons: number;
  onClose: () => void;
}

export const OrbitalPreviewPopover: React.FC<OrbitalPreviewPopoverProps> = ({
  subshell,
  block,
  boxIndex,
  electrons,
  onClose,
}) => {
  const meta = getOrbitalMeta(subshell, block, boxIndex);
  const n = Number(subshell[0]) || 1;
  const l = block === 's' ? 0 : block === 'p' ? 1 : 2;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-[2px] flex items-center justify-center p-4 no-select"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[300px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 shadow-2xl space-y-2.5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-xs font-extrabold text-slate-900 dark:text-white leading-tight">
              {meta.label}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
              {meta.subtitle}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Orbitalform schließen"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <OrbitalShapeSVG subshell={subshell} block={block} boxIndex={boxIndex} />

        <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800 text-[11px] font-mono text-slate-600 dark:text-slate-300">
          <span>
            n={n} · l={l} · mₗ={meta.ml}
          </span>
          <span className="font-bold text-indigo-600 dark:text-indigo-400">
            {electrons === 2 ? '↑↓ (2 e⁻)' : '↑ (1 e⁻)'}
          </span>
        </div>
      </div>
    </div>
  );
};
