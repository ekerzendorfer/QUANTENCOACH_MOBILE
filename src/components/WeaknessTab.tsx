import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Atom,
  ChevronDown,
  ChevronUp,
  Target,
} from 'lucide-react';
import { getWeakItemIds, QUANTUM_ERROR_META } from '../engine/quantumStorage';
import { formatConfigNotation, getQuizElements } from '../engine/quantumEngine';
import { hapticTap } from '../utils/haptics';
import type {
  ElementsDatabase,
  LevelId,
  PersistedQuantumState,
  QuantumErrorCategory,
} from '../types/quantum';

interface WeaknessTabProps {
  db: ElementsDatabase;
  state: PersistedQuantumState;
  selectedLevel: LevelId;
  onTrainWeaknesses: (itemIds: string[]) => void;
}

export const WeaknessTab: React.FC<WeaknessTabProps> = ({
  db,
  state,
  selectedLevel,
  onTrainWeaknesses,
}) => {
  const [overviewOpen, setOverviewOpen] = useState(false);

  const weakIds = useMemo(() => getWeakItemIds(state), [state]);

  const categoryList = useMemo(() => {
    const entries = (Object.keys(QUANTUM_ERROR_META) as QuantumErrorCategory[]).map(
      (key) => ({
        key,
        count: state.categoryErrors[key] ?? 0,
        meta: QUANTUM_ERROR_META[key],
      })
    );
    const maxCount = Math.max(1, ...entries.map((e) => e.count));
    return entries
      .sort((a, b) => b.count - a.count)
      .map((e) => ({ ...e, pct: Math.round((e.count / maxCount) * 100) }));
  }, [state.categoryErrors]);

  const levelElements = useMemo(() => {
    const enabled = getQuizElements(db);
    if (selectedLevel === 1) return enabled.filter((e) => e.level === 1);
    if (selectedLevel === 2) return enabled.filter((e) => e.level <= 2);
    return enabled;
  }, [db, selectedLevel]);

  return (
    <div className="flex-1 overflow-y-auto px-3.5 pt-3 pb-24 max-w-lg mx-auto w-full space-y-3.5 no-select">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 shrink-0 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <Target className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white leading-tight">
              Schwächen-Radar (Spaced Repetition)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
              {weakIds.length > 0
                ? `${weakIds.length} Element${weakIds.length === 1 ? '' : 'e'}/Kationen mit Fehlern oder Spickzettel vorgemerkt.`
                : 'Noch keine Problem-Elemente! Fehler und Spickzettel werden hier automatisch gesammelt.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={weakIds.length === 0}
          onClick={() => {
            hapticTap();
            onTrainWeaknesses(weakIds);
          }}
          className="w-full min-h-[46px] rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white text-xs sm:text-sm font-extrabold transition cursor-pointer disabled:cursor-not-allowed"
        >
          Problem-Elemente gezielt trainieren
        </button>
      </div>

      {/* Error Categories */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Fehlerkategorien
        </h3>
        <div className="space-y-2.5">
          {categoryList.map(({ key, count, meta, pct }) => (
            <div key={key} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800 dark:text-slate-100">
                  {meta.label}
                </span>
                <span className="font-mono font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                  {count}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    count > 0 ? 'bg-amber-500' : 'bg-slate-200 dark:bg-slate-700'
                  }`}
                  style={{ width: count > 0 ? `${Math.max(10, pct)}%` : '0%' }}
                />
              </div>
              {count > 0 && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  {meta.tip}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Weak Elements List */}
      {weakIds.length > 0 && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
          <div className="flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-rose-500" />
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              Wiederholen empfohlen
            </h3>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {weakIds.slice(0, 12).map((id) => {
              const rec = state.weaknesses[id];
              if (!rec) return null;
              return (
                <div key={id} className="py-2 flex items-center justify-between gap-2">
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                    {rec.label}
                  </div>
                  <div className="shrink-0 text-right text-[11px] font-bold tabular-nums">
                    {rec.mistakes > 0 && (
                      <span className="text-rose-600 dark:text-rose-400 mr-2">
                        {rec.mistakes} Fehler
                      </span>
                    )}
                    {rec.hintsUsed > 0 && (
                      <span className="text-indigo-600 dark:text-indigo-400">
                        {rec.hintsUsed}× Tipp
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Collapsible Quiz-Enabled Elements Reference */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <button
          type="button"
          onClick={() => {
            hapticTap();
            setOverviewOpen((v) => !v);
          }}
          className="w-full px-4 py-3.5 flex items-center justify-between text-left cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <Atom className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              Elemente-Übersicht Stufe {selectedLevel} ({levelElements.length})
            </span>
          </div>
          {overviewOpen ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </button>

        {overviewOpen && (
          <div className="px-4 pb-3 border-t border-slate-100 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            {levelElements.map((el) => (
              <div key={el.z} className="py-1.5 flex items-baseline justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <span className="font-extrabold text-slate-900 dark:text-white">
                    {el.symbol}
                  </span>
                  <span className="ml-1.5 text-slate-600 dark:text-slate-300">{el.name}</span>
                  <span className="ml-1.5 font-mono text-[10px] text-slate-400">
                    Z={el.z}
                  </span>
                </div>
                <span className="shrink-0 font-mono text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                  {formatConfigNotation(el.coreLabel, el.valenceOrbitals, el.symbol === 'Pd')}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
