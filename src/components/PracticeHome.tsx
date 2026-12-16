import React from 'react';
import { Flame, Heart, Infinity as InfinityIcon, Play, Sparkles } from 'lucide-react';
import {
  DifficultyLevel,
  FocusFilter,
  GameMode,
  PracticeMode,
} from '../types/chemistry';
import { haptics } from '../utils/haptics';

interface PracticeHomeProps {
  level: DifficultyLevel;
  practiceMode: PracticeMode;
  gameMode: Exclude<GameMode, 'duel'>;
  focus: FocusFilter;
  onChangeLevel: (l: DifficultyLevel) => void;
  onChangePracticeMode: (m: PracticeMode) => void;
  onChangeGameMode: (g: Exclude<GameMode, 'duel'>) => void;
  onClearFocus: () => void;
  onStart: () => void;
}

const LEVELS: { id: DifficultyLevel; title: string; subtitle: string; badge: string }[] = [
  {
    id: 1,
    title: 'Stufe 1 · SEK 1 Basis',
    subtitle: 'Hauptgruppen (Z = 1–20), Bohr-Schalen & Wertigkeit',
    badge: 'K·L·M·N',
  },
  {
    id: 2,
    title: 'Stufe 2 · SEK 2 Basis',
    subtitle: 's-, p-, d-Orbitale (Z = 1–36), Edelgaskern & Wertigkeit',
    badge: 's·p·d',
  },
  {
    id: 3,
    title: 'Stufe 3 · SEK 2 Experte',
    subtitle: 'Quantenzahlen (n, l, mₗ, mₛ), Cr/Cu-Ausnahmen & Kationen',
    badge: 'n·l·mₗ·mₛ',
  },
];

const MODES: { id: PracticeMode; title: string; desc: string }[] = [
  { id: 'aufbau', title: 'Aufbau & Besetzen', desc: 'Schalen / Kästchen interaktiv füllen' },
  { id: 'pse_bridge', title: 'PSE- & Wertigkeits-Brücke', desc: 'Rückwärts-Diagnose direkt im Mini-PSE' },
  { id: 'quantum_debug', title: 'Quanten-Code & Fehlersuche', desc: 'Swipe-Fehlerdiagnose & Quantenzahlen' },
  { id: 'mixed', title: 'Misch-Modus', desc: 'Alle Modi abwechselnd kombiniert' },
];

const FOCUS_LABELS: Record<FocusFilter, string> = {
  all: 'Alle Elemente',
  main_groups: 'Nur Hauptgruppen',
  d_block: 'Nur d-Block',
  cations: 'Nur Kationen (Stufe 3)',
};

export const PracticeHome: React.FC<PracticeHomeProps> = ({
  level,
  practiceMode,
  gameMode,
  focus,
  onChangeLevel,
  onChangePracticeMode,
  onChangeGameMode,
  onClearFocus,
  onStart,
}) => {
  return (
    <div className="w-full max-w-lg lg:max-w-4xl mx-auto px-3.5 pt-2.5 pb-24 flex flex-col gap-3">
      {/* Active Teacher Preset Focus Notice if active */}
      {focus !== 'all' && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 flex items-center justify-between text-xs">
          <span className="font-semibold text-amber-900 dark:text-amber-200">
            Lehrkraft-Fokus aktiv: {FOCUS_LABELS[focus]}
          </span>
          <button
            type="button"
            onClick={onClearFocus}
            className="underline font-bold text-amber-800 dark:text-amber-300 ml-2 whitespace-nowrap"
          >
            Aufheben
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        {/* Column 1: Difficulty Level */}
        <section className="lg:col-span-6 flex flex-col gap-1.5">
          <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400 px-0.5">
            1. Schwierigkeitsstufe wählen
          </h2>
          <div className="flex flex-col gap-1.5">
            {LEVELS.map((lv) => {
              const active = level === lv.id;
              return (
                <button
                  key={lv.id}
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    onChangeLevel(lv.id);
                  }}
                  className={`no-select w-full text-left rounded-2xl border px-3.5 py-2.5 transition-all active:scale-[0.99] ${
                    active
                      ? 'border-[#4f46e5] bg-indigo-50/75 dark:bg-indigo-950/45 ring-1 ring-indigo-400/40'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131c31] hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-sm font-bold ${
                        active ? 'text-[#4f46e5] dark:text-indigo-300' : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {lv.title}
                    </span>
                    <span className="text-[11px] font-mono font-semibold text-slate-500 dark:text-slate-400">
                      {lv.badge}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                    {lv.subtitle}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Column 2: Practice Mode + Game Mode */}
        <div className="lg:col-span-6 flex flex-col gap-3">
          <section className="flex flex-col gap-1.5">
            <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400 px-0.5">
              2. Übungsmodus
            </h2>
            <div className="grid grid-cols-2 gap-1.5">
              {MODES.map((m) => {
                const active = practiceMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      onChangePracticeMode(m.id);
                    }}
                    className={`no-select text-left rounded-2xl border px-3 py-2.5 transition-all active:scale-[0.98] ${
                      active
                        ? 'border-[#0d9488] bg-teal-50/75 dark:bg-teal-950/45 ring-1 ring-teal-400/40'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131c31]'
                    }`}
                  >
                    <div
                      className={`text-xs font-bold leading-snug ${
                        active ? 'text-[#0d9488] dark:text-teal-300' : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {m.title}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-tight">
                      {m.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="flex flex-col gap-1.5">
            <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400 px-0.5">
              3. Spielmodus
            </h2>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'free', label: 'Freies Training', icon: InfinityIcon },
                  { id: 'sprint', label: '90s-Sprint', icon: Flame },
                  { id: 'survival', label: '3-Leben', icon: Heart },
                ] as const
              ).map((gm) => {
                const Icon = gm.icon;
                const active = gameMode === gm.id;
                return (
                  <button
                    key={gm.id}
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      onChangeGameMode(gm.id);
                    }}
                    className={`no-select min-h-[48px] rounded-xl border px-2 py-2 flex flex-col items-center justify-center gap-0.5 transition-all active:scale-[0.97] ${
                      active
                        ? 'border-slate-900 dark:border-slate-100 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131c31] text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="text-[11px] font-bold whitespace-nowrap">{gm.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Primary Start CTA */}
          <button
            type="button"
            onClick={() => {
              haptics.success();
              onStart();
            }}
            className="w-full min-h-[50px] rounded-2xl bg-[#4f46e5] hover:bg-indigo-700 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all"
          >
            <Play className="w-4 h-4 fill-current" />
            Training starten
          </button>

          {/* Compact Block Color Legend */}
          <div className="flex items-center justify-center gap-4 text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#4f46e5]" />
              s-Block
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#0d9488]" />
              p-Block
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#d97706]" />
              d-Block
            </span>
          </div>
        </div>
      </div>

      {/* Subtle Tip for Long-Press Spickzettel */}
      <div className="text-center text-[11px] text-slate-400 dark:text-slate-500 flex items-center justify-center gap-1">
        <Sparkles className="w-3 h-3" />
        <span>Tipp: 100 % offline · Spickzettel per Buch-Icon oder Long-Press aufs Element</span>
      </div>
    </div>
  );
};
