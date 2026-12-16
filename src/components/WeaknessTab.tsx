import React, { useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp, Play, RotateCcw } from 'lucide-react';
import { formatTargetConfig, romanMainGroup } from '../engine/quantumEngine';
import { getProblemSymbols } from '../engine/storage';
import {
  DifficultyLevel,
  ElementsDatabase,
  PersistedState,
  RULE_CATEGORY_LABELS,
  RuleCategory,
} from '../types/chemistry';
import { haptics } from '../utils/haptics';
import { getBlockAccent } from './MiniPSE';

interface WeaknessTabProps {
  db: ElementsDatabase;
  level: DifficultyLevel;
  state: PersistedState;
  onTrainProblems: (symbols: string[]) => void;
  onResetWeaknesses: () => void;
}

export const WeaknessTab: React.FC<WeaknessTabProps> = ({
  db,
  level,
  state,
  onTrainProblems,
  onResetWeaknesses,
}) => {
  const [overviewOpen, setOverviewOpen] = useState(false);

  const problemSymbols = getProblemSymbols(state);
  const topRules = (Object.entries(state.ruleErrors) as [RuleCategory, number][])
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);

  const levelElements = db.elements.filter((el) => {
    if (level === 1) return el.level === 1;
    if (level === 2) return el.level <= 2 && !el.isException;
    return el.level <= 3;
  });

  return (
    <div className="w-full max-w-lg lg:max-w-4xl mx-auto px-3.5 pt-2.5 pb-24 flex flex-col gap-3">
      {/* Targeted Weakness Training Banner */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131c31] p-4 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#d97706]" />
              Persönliche Schwächen &amp; Wiederholung
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Elemente mit Fehlern oder geöffnetem Spickzettel werden hier automatisch gesammelt.
            </p>
          </div>
          {(problemSymbols.length > 0 || topRules.length > 0) && (
            <button
              type="button"
              onClick={onResetWeaknesses}
              className="text-xs text-slate-400 hover:text-rose-500 inline-flex items-center gap-1 shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          )}
        </div>

        <button
          type="button"
          disabled={problemSymbols.length === 0}
          onClick={() => {
            haptics.success();
            onTrainProblems(problemSymbols);
          }}
          className="w-full min-h-[46px] rounded-xl bg-[#d97706] hover:bg-amber-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white font-bold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
        >
          <Play className="w-4 h-4 fill-current" />
          {problemSymbols.length > 0
            ? `Problem-Elemente gezielt trainieren (${problemSymbols.length})`
            : 'Aktuell keine Problem-Elemente offen'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* Problem Elements List */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131c31] p-3.5">
          <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-2">
            Elemente zum Wiederholen
          </h3>
          {problemSymbols.length === 0 ? (
            <p className="text-xs text-slate-400 dark:text-slate-500 py-4 text-center">
              Super! Noch keine Fehler oder Spickzettel-Markierungen vorhanden.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {problemSymbols.slice(0, 12).map((sym) => {
                const stat = state.elementStats[sym];
                const el = db.elements.find((e) => e.symbol === sym);
                const cat = db.cationChallenges.find((c) => c.symbol === sym);
                const accent = getBlockAccent(el?.block ?? 'd');
                return (
                  <div key={sym} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-lg ${accent.bg} text-white font-bold flex items-center justify-center shrink-0`}
                      >
                        {sym}
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 dark:text-white truncate">
                          {cat ? cat.name : el ? el.name : sym}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {stat.flagged ? 'Spickzettel genutzt · ' : ''}
                          {stat.errors} Fehler / {stat.attempts} Versuche
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onTrainProblems([sym])}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-[#4f46e5] whitespace-nowrap"
                    >
                      Üben
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Rule Category Breakdown */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131c31] p-3.5">
          <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-2">
            Häufige Regel-Fallen
          </h3>
          {topRules.length === 0 ? (
            <p className="text-xs text-slate-400 dark:text-slate-500 py-4 text-center">
              Hier erscheinen deine häufigsten Regelverstöße (z. B. Hund&apos;sche Regel, Wertigkeit, Quantenzahlen).
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {topRules.map(([cat, count]) => {
                const max = topRules[0][1] || 1;
                const pct = Math.max(12, Math.round((count / max) * 100));
                return (
                  <div key={cat} className="text-xs">
                    <div className="flex items-center justify-between mb-0.5">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {RULE_CATEGORY_LABELS[cat]}
                      </span>
                      <span className="font-mono font-bold tabular-nums text-rose-600 dark:text-rose-400">
                        {count}×
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-rose-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Collapsible Mini-Overview of Selected Level Elements */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131c31] overflow-hidden">
        <button
          type="button"
          onClick={() => {
            haptics.tap();
            setOverviewOpen((v) => !v);
          }}
          className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-100"
        >
          <span>Element-Übersicht für Stufe {level} ({levelElements.length} Elemente)</span>
          {overviewOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {overviewOpen && (
          <div className="px-3 pb-3 border-t border-slate-100 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/80 max-h-[340px] overflow-y-auto">
            {levelElements.map((el) => {
              const accent = getBlockAccent(el.block);
              return (
                <div key={el.symbol} className="py-2 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-[10px] text-slate-400 w-5">{el.z}</span>
                    <span className={`font-extrabold ${accent.text} w-6`}>{el.symbol}</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {el.name}
                    </span>
                  </div>
                  <div className="text-right font-mono text-[11px] text-slate-600 dark:text-slate-300 shrink-0">
                    {level === 1
                      ? `${el.shells.join('·')} | ${romanMainGroup(el.mainGroup)}. HG | ${el.typicalCharge}`
                      : `${formatTargetConfig(el.coreLabel, el.valenceOrbitals)} | ${el.typicalCharge}`}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
