import React, { useState } from 'react';
import { Award, CheckCircle2, Flame, Trophy } from 'lucide-react';
import { getRankForXp, QUANTUM_RANKS } from '../engine/quantumStorage';
import type { LevelId, PersistedQuantumState } from '../types/quantum';

interface RanksTabProps {
  state: PersistedQuantumState;
}

const MODE_LABELS: Record<string, string> = {
  build: 'Aufbau & Besetzen',
  bridge: 'PSE → Valenz',
  code: 'Quanten-Code & Fehler',
  mixed: 'Misch-Modus',
};

const GAME_LABELS: Record<string, string> = {
  free: 'Frei',
  sprint: '90s-Sprint',
  survival: 'Survival',
  duel: 'Duell',
};

export const RanksTab: React.FC<RanksTabProps> = ({ state }) => {
  const [filterLevel, setFilterLevel] = useState<'all' | LevelId>('all');
  const { current, next, progress } = getRankForXp(state.xp);
  const accuracy =
    state.totalSolved > 0 ? Math.round((state.totalCorrect / state.totalSolved) * 100) : 0;

  const filteredScores = state.highscores.filter(
    (h) => filterLevel === 'all' || h.level === filterLevel
  );

  return (
    <div className="flex-1 overflow-y-auto px-3.5 pt-3 pb-24 max-w-lg mx-auto w-full space-y-3.5 no-select">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Aktueller Rang
              </div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white leading-tight">
                {current.name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{current.subtitle}</p>
            </div>
          </div>
          <div className="text-right tabular-nums">
            <div className="text-lg font-extrabold text-indigo-600 dark:text-indigo-400">
              {state.xp}
            </div>
            <div className="text-[10px] font-bold uppercase text-slate-400">XP</div>
          </div>
        </div>

        <div className="space-y-1">
          <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
          <div className="flex justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
            <span>{current.name}</span>
            <span>
              {next ? `Noch ${next.minXp - state.xp} XP bis ${next.name}` : 'Höchster Rang erreicht!'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2 text-center">
            <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Gelöst</div>
            <div className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
              {state.totalSolved}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2 text-center">
            <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Quote</div>
            <div className="text-base font-extrabold text-teal-600 dark:text-teal-400 tabular-nums">
              {accuracy}%
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2 text-center">
            <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Max-Combo</div>
            <div className="text-base font-extrabold text-amber-600 dark:text-amber-400 tabular-nums inline-flex items-center gap-0.5">
              <Flame className="w-3.5 h-3.5" />
              {state.bestCombo}
            </div>
          </div>
        </div>
      </div>

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Rang-Stufen
        </h3>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {QUANTUM_RANKS.map((rank) => {
            const unlocked = state.xp >= rank.minXp;
            return (
              <div key={rank.id} className="py-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${
                      unlocked
                        ? 'text-teal-600 dark:text-teal-400'
                        : 'text-slate-300 dark:text-slate-700'
                    }`}
                  />
                  <div className="min-w-0">
                    <div
                      className={`text-xs font-extrabold truncate ${
                        unlocked
                          ? 'text-slate-900 dark:text-white'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {rank.name}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">{rank.subtitle}</div>
                  </div>
                </div>
                <span className="shrink-0 font-mono text-[11px] font-bold text-slate-400 tabular-nums">
                  {rank.minXp} XP
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Trophy className="w-4 h-4 text-amber-500" />
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              Highscores
            </h3>
          </div>
          <div className="flex gap-1">
            {(['all', 1, 2, 3] as const).map((lv) => (
              <button
                key={String(lv)}
                type="button"
                onClick={() => setFilterLevel(lv)}
                className={`px-2 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer ${
                  filterLevel === lv
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                {lv === 'all' ? 'Alle' : `S${lv}`}
              </button>
            ))}
          </div>
        </div>

        {filteredScores.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-2">
            Noch keine Einträge in dieser Stufe.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredScores.slice(0, 12).map((hs, idx) => (
              <div key={hs.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-5 font-extrabold text-slate-400 tabular-nums">
                    {idx + 1}.
                  </span>
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 dark:text-white truncate">
                      Stufe {hs.level} · {MODE_LABELS[hs.practiceMode] ?? hs.practiceMode}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {GAME_LABELS[hs.gameMode] ?? hs.gameMode}
                      {hs.seed ? ` (${hs.seed})` : ''} · {hs.accuracy}% · {hs.solved} Aufg.
                    </div>
                  </div>
                </div>
                <span className="shrink-0 font-extrabold text-indigo-600 dark:text-indigo-400 tabular-nums">
                  {hs.score} Pkt
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
