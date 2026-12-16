import React, { useState } from 'react';
import { Award, Medal, Trophy } from 'lucide-react';
import {
  formatGameModeLabel,
  formatModeLabel,
  getCurrentRank,
  RANKS,
} from '../engine/storage';
import { DifficultyLevel, PersistedState } from '../types/chemistry';
import { haptics } from '../utils/haptics';

interface RanksTabProps {
  state: PersistedState;
}

export const RanksTab: React.FC<RanksTabProps> = ({ state }) => {
  const [filterLevel, setFilterLevel] = useState<DifficultyLevel | 'all'>('all');
  const { current, next, progressPct } = getCurrentRank(state.xp);
  const accuracy =
    state.totalSolved > 0 ? Math.round((state.totalCorrect / state.totalSolved) * 100) : 0;

  const filteredScores = state.highscores.filter(
    (h) => filterLevel === 'all' || h.level === filterLevel
  );

  return (
    <div className="w-full max-w-lg lg:max-w-4xl mx-auto px-3.5 pt-2.5 pb-24 flex flex-col gap-3">
      {/* Rank Progress Hero */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131c31] p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Dein aktueller Rang ({current.id}/6)
            </span>
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2 mt-0.5">
              <Award className="w-5 h-5 text-[#4f46e5]" />
              {current.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {current.subtitle}
            </p>
          </div>
          <div className="text-right font-mono tabular-nums">
            <div className="text-lg font-extrabold text-[#4f46e5] dark:text-indigo-400">
              {state.xp} XP
            </div>
            {next && (
              <div className="text-[10px] text-slate-400">
                Noch {Math.max(0, next.minXp - state.xp)} bis {next.title}
              </div>
            )}
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-3 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-[#4f46e5] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* 3 Key Stats */}
        <div className="grid grid-cols-3 gap-2 mt-3.5 pt-3 border-t border-slate-100 dark:border-slate-800 text-center">
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Gelöst</div>
            <div className="text-base font-mono font-bold tabular-nums text-slate-900 dark:text-white">
              {state.totalSolved}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Trefferquote</div>
            <div className="text-base font-mono font-bold tabular-nums text-[#0d9488] dark:text-teal-400">
              {accuracy}%
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Beste Serie</div>
            <div className="text-base font-mono font-bold tabular-nums text-[#d97706] dark:text-amber-400">
              {state.bestStreak}
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* 6 Ranks Ladder */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131c31] p-3.5">
          <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-2 flex items-center gap-1.5">
            <Medal className="w-3.5 h-3.5" />
            Die 6 Quanten-Ränge
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {RANKS.map((r) => {
              const unlocked = state.xp >= r.minXp;
              const isCurrent = current.id === r.id;
              return (
                <div
                  key={r.id}
                  className={`py-2 flex items-center justify-between gap-2 text-xs ${
                    unlocked ? '' : 'opacity-45'
                  }`}
                >
                  <div>
                    <div
                      className={`font-bold ${
                        isCurrent
                          ? 'text-[#4f46e5] dark:text-indigo-400'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {r.id}. {r.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {r.subtitle}
                    </div>
                  </div>
                  <span className="font-mono text-[11px] font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                    {r.minXp} XP
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Highscores per Level/Mode */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131c31] p-3.5 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-[#d97706]" />
              Bestenliste
            </h3>
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
              {(['all', 1, 2, 3] as const).map((lv) => (
                <button
                  key={String(lv)}
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    setFilterLevel(lv);
                  }}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors ${
                    filterLevel === lv
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {lv === 'all' ? 'Alle' : `S${lv}`}
                </button>
              ))}
            </div>
          </div>

          {filteredScores.length === 0 ? (
            <p className="text-xs text-slate-400 dark:text-slate-500 py-6 text-center">
              Spiele eine Runde im 90s-Sprint, 3-Leben-Survival oder Klassen-Duell, um deinen ersten Highscore einzutragen!
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredScores.slice(0, 8).map((hs, idx) => (
                <div key={hs.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono font-bold text-slate-400 w-4">{idx + 1}.</span>
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 dark:text-white truncate">
                        {formatGameModeLabel(hs.gameMode)} · Stufe {hs.level}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {formatModeLabel(hs.practiceMode)} · {hs.date}
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums shrink-0">
                    <div className="font-bold text-[#4f46e5] dark:text-indigo-400">
                      {hs.score} Pkt
                    </div>
                    <div className="text-[10px] text-slate-400">{hs.accuracy}%</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
