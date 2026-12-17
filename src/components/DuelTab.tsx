import React, { useState } from 'react';
import { Copy, Play, RefreshCw, Swords, Trash2, Trophy } from 'lucide-react';
import { generateDuelSeed, parseDuelSeed } from '../engine/prng';
import { hapticTap } from '../utils/haptics';
import type { DuelLeaderboardEntry, LevelId } from '../types/quantum';

interface DuelTabProps {
  defaultLevel: LevelId;
  initialSeed?: string;
  leaderboard: DuelLeaderboardEntry[];
  onStartDuel: (level: LevelId, seed: string) => void;
  onClearLeaderboard: () => void;
}

export const DuelTab: React.FC<DuelTabProps> = ({
  defaultLevel,
  initialSeed,
  leaderboard,
  onStartDuel,
  onClearLeaderboard,
}) => {
  const [level, setLevel] = useState<LevelId>(defaultLevel);
  const [seedInput, setSeedInput] = useState<string>(() => initialSeed || generateDuelSeed(defaultLevel));
  const [copied, setCopied] = useState(false);

  const parsed = parseDuelSeed(seedInput);
  const effectiveLevel: LevelId = parsed.level ?? level;
  const effectiveSeed = parsed.normalized || generateDuelSeed(level);

  const handleNewSeed = (lv: LevelId = level) => {
    hapticTap();
    setSeedInput(generateDuelSeed(lv));
  };

  const handleCopySeed = async () => {
    hapticTap();
    try {
      await navigator.clipboard.writeText(effectiveSeed);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const matchingBoard = leaderboard.filter((e) => e.seed === effectiveSeed);
  const displayedBoard = matchingBoard.length > 0 ? matchingBoard : leaderboard.slice(0, 10);

  return (
    <div className="flex-1 overflow-y-auto px-3.5 pt-3 pb-24 max-w-lg mx-auto w-full space-y-4 no-select">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3.5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 shrink-0 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <Swords className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white leading-tight">
              Klassen-Duell (15 Aufgaben, ohne Doppelte)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
              Gleicher Seed = exakt dieselben 15 unterschiedlichen Aufgaben auf allen Smartphones – 100 % offline ohne Server.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {([1, 2, 3] as LevelId[]).map((lv) => {
            const active = effectiveLevel === lv;
            return (
              <button
                key={lv}
                type="button"
                onClick={() => {
                  setLevel(lv);
                  handleNewSeed(lv);
                }}
                className={`min-h-[40px] rounded-xl border text-xs font-extrabold transition cursor-pointer ${
                  active
                    ? 'border-indigo-600 bg-indigo-600 text-white'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200'
                }`}
              >
                Stufe {lv}
              </button>
            );
          })}
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
            Duell-Code (Seed)
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={seedInput}
              maxLength={10}
              onChange={(e) => setSeedInput(e.target.value.toUpperCase())}
              placeholder="z. B. Q2-4918"
              className="flex-1 min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-base font-bold tracking-wider text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
            />
            <button
              type="button"
              onClick={() => handleNewSeed(effectiveLevel)}
              aria-label="Neuen Seed erzeugen"
              className="min-w-[44px] min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleCopySeed}
              aria-label="Seed kopieren"
              className="min-w-[44px] min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
            >
              <Copy className={`w-4 h-4 ${copied ? 'text-teal-600' : ''}`} />
            </button>
          </div>
          {copied && (
            <p className="mt-1 text-[11px] font-bold text-teal-600 dark:text-teal-400">
              Code {effectiveSeed} kopiert!
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            hapticTap();
            onStartDuel(effectiveLevel, effectiveSeed);
          }}
          className="w-full min-h-[48px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-xs cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>Duell starten ({effectiveSeed})</span>
        </button>
      </div>

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-500" />
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              {matchingBoard.length > 0
                ? `Rangliste · ${effectiveSeed}`
                : 'Lokale Klassen-Rangliste'}
            </h3>
          </div>
          {leaderboard.length > 0 && (
            <button
              type="button"
              onClick={onClearLeaderboard}
              className="text-[11px] font-semibold text-slate-400 hover:text-rose-500 inline-flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Leeren
            </button>
          )}
        </div>

        {displayedBoard.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-3 text-center">
            Noch keine Duell-Ergebnisse gespeichert. Starte ein Klassen-Duell!
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {displayedBoard.map((entry, idx) => (
              <div
                key={entry.id}
                className="py-2 flex items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-5 text-center font-extrabold text-slate-400 tabular-nums">
                    {idx + 1}.
                  </span>
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 dark:text-white truncate">
                      {entry.name}
                    </div>
                    <div className="text-[10px] font-mono text-slate-400">
                      {entry.seed} · {entry.accuracy}% · {entry.timeSec}s
                    </div>
                  </div>
                </div>
                <span className="shrink-0 font-extrabold text-indigo-600 dark:text-indigo-400 tabular-nums">
                  {entry.score} Pkt
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
