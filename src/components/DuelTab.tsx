import React, { useState } from 'react';
import { Copy, RefreshCw, Swords, Trash2, Trophy } from 'lucide-react';
import { generateDuelSeed, parseDuelSeed } from '../engine/prng';
import { formatLevelShort } from '../engine/storage';
import { DifficultyLevel, DuelLeaderboardEntry } from '../types/chemistry';
import { haptics } from '../utils/haptics';

interface DuelTabProps {
  defaultLevel: DifficultyLevel;
  duelBoard: DuelLeaderboardEntry[];
  onStartDuel: (seed: string, level: DifficultyLevel) => void;
  onClearBoard: () => void;
}

export const DuelTab: React.FC<DuelTabProps> = ({
  defaultLevel,
  duelBoard,
  onStartDuel,
  onClearBoard,
}) => {
  const [level, setLevel] = useState<DifficultyLevel>(defaultLevel);
  const [seedInput, setSeedInput] = useState<string>(() => generateDuelSeed(defaultLevel));
  const [copied, setCopied] = useState(false);

  const handleLevelChange = (nextLv: DifficultyLevel) => {
    haptics.tap();
    setLevel(nextLv);
    setSeedInput(generateDuelSeed(nextLv));
  };

  const handleNewSeed = () => {
    haptics.tap();
    setSeedInput(generateDuelSeed(level));
  };

  const handleCopySeed = async () => {
    haptics.tap();
    try {
      await navigator.clipboard.writeText(seedInput.trim().toUpperCase());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleLaunch = () => {
    const parsed = parseDuelSeed(seedInput);
    const finalSeed = parsed.normalized || generateDuelSeed(level);
    const finalLevel = parsed.level ?? level;
    haptics.success();
    onStartDuel(finalSeed, finalLevel);
  };

  return (
    <div className="w-full max-w-lg lg:max-w-4xl mx-auto px-3.5 pt-2.5 pb-24 flex flex-col gap-3">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        {/* Seed Configurator */}
        <section className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131c31] p-4 flex flex-col gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Swords className="w-4 h-4 text-[#4f46e5]" />
              Klassen-Duell (15 Aufgaben)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
              Serverlos &amp; deterministisch: Alle mit demselben Seed-Code erhalten exakt dieselben 15 Aufgaben in derselben Reihenfolge.
            </p>
          </div>

          {/* Level selector */}
          <div className="grid grid-cols-3 gap-1.5">
            {([1, 2, 3] as DifficultyLevel[]).map((lv) => (
              <button
                key={lv}
                type="button"
                onClick={() => handleLevelChange(lv)}
                className={`min-h-[40px] rounded-xl border text-xs font-bold transition-colors ${
                  level === lv
                    ? 'bg-[#4f46e5] border-[#4f46e5] text-white'
                    : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                Stufe {lv}
              </button>
            ))}
          </div>

          {/* Seed Code Box */}
          <div>
            <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
              Duell-Seed eingeben oder neu erzeugen
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={seedInput}
                onChange={(e) => setSeedInput(e.target.value.toUpperCase())}
                maxLength={12}
                placeholder="z. B. Q2-4812"
                className="flex-1 min-h-[46px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-base font-bold tracking-wider text-slate-900 dark:text-white uppercase focus:outline-none focus:border-[#4f46e5]"
              />
              <button
                type="button"
                onClick={handleNewSeed}
                aria-label="Neuen Seed erzeugen"
                className="min-w-[46px] min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 flex items-center justify-center text-slate-600 dark:text-slate-300 active:scale-95 transition-transform"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleCopySeed}
                aria-label="Seed kopieren"
                className="min-w-[46px] min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 flex items-center justify-center text-slate-600 dark:text-slate-300 active:scale-95 transition-transform"
              >
                <Copy className={`w-4 h-4 ${copied ? 'text-emerald-500' : ''}`} />
              </button>
            </div>
            {copied && (
              <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1">
                Seed-Code kopiert! Einfach an die Tafel schreiben oder teilen.
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={handleLaunch}
            className="w-full min-h-[48px] rounded-xl bg-[#4f46e5] hover:bg-indigo-700 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all"
          >
            <Swords className="w-4 h-4" />
            Duell mit {seedInput || `Q${level}-1000`} starten
          </button>
        </section>

        {/* Local Class Leaderboard */}
        <section className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131c31] p-4 flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-[#d97706]" />
              Lokale Klassen-Tabelle
            </h3>
            {duelBoard.length > 0 && (
              <button
                type="button"
                onClick={onClearBoard}
                className="text-xs text-slate-400 hover:text-rose-500 inline-flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Leeren
              </button>
            )}
          </div>

          {duelBoard.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 dark:text-slate-500">
              Noch keine Duell-Ergebnisse gespeichert. Starte ein Klassen-Duell und trage dich nach den 15 Aufgaben ein!
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {duelBoard.slice(0, 10).map((entry, idx) => (
                <div key={entry.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-5 text-center font-mono font-bold text-slate-400">
                      {idx + 1}.
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 dark:text-white truncate">
                        {entry.playerName}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                        {entry.seed} · {formatLevelShort(entry.level)}
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums shrink-0">
                    <div className="font-bold text-[#4f46e5] dark:text-indigo-400">
                      {entry.score} Pkt
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {entry.correct}/{entry.total} · {entry.timeSec}s
                    </div>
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
