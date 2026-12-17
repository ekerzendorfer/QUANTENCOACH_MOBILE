import React from 'react';
import {
  Atom,
  Flame,
  Grid2x2,
  Heart,
  Infinity as InfinityIcon,
  Play,
  ShieldAlert,
  Shuffle,
  X,
} from 'lucide-react';
import { hapticTap } from '../utils/haptics';
import type {
  FocusFilter,
  GameMode,
  LevelId,
  PracticeMode,
} from '../types/quantum';

interface PracticeHomeProps {
  level: LevelId;
  practiceMode: PracticeMode;
  gameMode: GameMode;
  focus: FocusFilter;
  onSelectLevel: (level: LevelId) => void;
  onSelectPracticeMode: (mode: PracticeMode) => void;
  onSelectGameMode: (mode: GameMode) => void;
  onClearFocus: () => void;
  onStart: () => void;
}

const FOCUS_LABELS: Record<FocusFilter, string> = {
  all: 'Alle der Stufe',
  main_groups: 'Nur Hauptgruppen',
  d_block: 'Nur d-Block (3d & 4d)',
  period5: 'Nur 5. Periode (Rb–Xe)',
  exceptions: 'Ausnahmen (Cr/Cu/Mo/Pd/Ag)',
  cations: 'Nur Kationen (inkl. Ag⁺, Cd²⁺)',
};

const LEVEL_CARDS: { id: LevelId; title: string; badge: string; desc: string }[] = [
  {
    id: 1,
    title: 'Stufe 1 · Basis',
    badge: 'SEK 1',
    desc: 'Hauptgruppen (Z = 1–20), Schalen & Wertigkeit',
  },
  {
    id: 2,
    title: 'Stufe 2 · Fortgeschritten',
    badge: 'SEK 2',
    desc: 's-, p-, d-Orbitale (bis 5. Periode), Edelgaskern & Wertigkeit',
  },
  {
    id: 3,
    title: 'Stufe 3 · Experte',
    badge: 'SEK 2',
    desc: 'Quantenzahlen (n = 1–5), Ausnahmen (Cr/Cu/Mo/Pd/Ag) & Kationen',
  },
];

export const PracticeHome: React.FC<PracticeHomeProps> = ({
  level,
  practiceMode,
  gameMode,
  focus,
  onSelectLevel,
  onSelectPracticeMode,
  onSelectGameMode,
  onClearFocus,
  onStart,
}) => {
  const modes: {
    id: PracticeMode;
    title: string;
    subtitle: string;
    accent: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'build',
      title: 'Aufbau & Besetzen',
      subtitle: level === 1 ? 'Bohr-Schalen (K–N)' : 'Orbitale + Orbitalform',
      accent: 'text-indigo-600 dark:text-indigo-400',
      icon: <Atom className="w-4 h-4" />,
    },
    {
      id: 'bridge',
      title: 'PSE → Valenz',
      subtitle: 'Valenzelektronen & Ladung',
      accent: 'text-teal-600 dark:text-teal-400',
      icon: <Grid2x2 className="w-4 h-4" />,
    },
    {
      id: 'code',
      title: 'Quanten-Code & Fehler',
      subtitle: level === 3 ? 'n=1–5 Code & Swipe' : 'Fehlersuche-Swipe',
      accent: 'text-amber-600 dark:text-amber-400',
      icon: <ShieldAlert className="w-4 h-4" />,
    },
    {
      id: 'mixed',
      title: 'Misch-Modus',
      subtitle: 'Alle Themen gemischt',
      accent: 'text-rose-600 dark:text-rose-400',
      icon: <Shuffle className="w-4 h-4" />,
    },
  ];

  return (
    <div className="flex-1 overflow-y-auto px-3.5 pt-2.5 pb-24 max-w-lg mx-auto w-full space-y-3 no-select">
      {/* Level Selector with v1.2 Descriptions */}
      <section className="space-y-1.5">
        <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-0.5">
          Kompetenzstufe
        </h2>
        <div className="space-y-1.5">
          {LEVEL_CARDS.map((lv) => {
            const active = level === lv.id;
            return (
              <button
                key={lv.id}
                type="button"
                onClick={() => {
                  hapticTap();
                  onSelectLevel(lv.id);
                }}
                className={`w-full px-3 py-2 rounded-xl border text-left transition cursor-pointer ${
                  active
                    ? 'border-indigo-600 bg-indigo-600 text-white shadow-xs'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:border-indigo-400'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold">{lv.title}</span>
                  <span
                    className={`text-[10px] font-mono font-bold ${
                      active ? 'text-indigo-100' : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {lv.badge}
                  </span>
                </div>
                <p
                  className={`text-[11px] font-medium mt-0.5 leading-snug ${
                    active ? 'text-indigo-100' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {lv.desc}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Teacher Preset Focus Banner */}
      {focus !== 'all' && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3 py-1.5">
          <div className="text-xs font-bold text-amber-900 dark:text-amber-200 truncate">
            Fokus aktiv: {FOCUS_LABELS[focus]}
          </div>
          <button
            type="button"
            onClick={() => {
              hapticTap();
              onClearFocus();
            }}
            aria-label="Fokus aufheben"
            className="p-1 rounded-lg text-amber-700 dark:text-amber-300 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 2x2 Grid of Practice Modes */}
      <section>
        <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 px-0.5">
          Übungsmodus
        </h2>
        <div className="grid grid-cols-2 gap-2">
          {modes.map((m) => {
            const active = practiceMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  hapticTap();
                  onSelectPracticeMode(m.id);
                }}
                className={`min-h-[68px] p-2.5 rounded-xl border text-left transition flex flex-col justify-between cursor-pointer ${
                  active
                    ? 'border-indigo-600 bg-indigo-50/80 dark:bg-indigo-950/50 ring-1 ring-indigo-500'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-400'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className={m.accent}>{m.icon}</span>
                  {active && (
                    <span className="text-[10px] font-extrabold text-indigo-600 dark:text-indigo-400">
                      Aktiv
                    </span>
                  )}
                </div>
                <div className="mt-1">
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white leading-tight">
                    {m.title}
                  </div>
                  <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400 leading-tight mt-0.5">
                    {m.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Game Mode Selector */}
      <section>
        <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 px-0.5">
          Spielmodus
        </h2>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'free', label: 'Frei', sub: 'Ohne Druck', icon: <InfinityIcon className="w-3.5 h-3.5" /> },
              { id: 'sprint', label: '90s-Sprint', sub: 'Combo ×4', icon: <Flame className="w-3.5 h-3.5" /> },
              { id: 'survival', label: 'Survival', sub: '3 Leben', icon: <Heart className="w-3.5 h-3.5" /> },
            ] as const
          ).map((gm) => {
            const active = gameMode === gm.id;
            return (
              <button
                key={gm.id}
                type="button"
                onClick={() => {
                  hapticTap();
                  onSelectGameMode(gm.id);
                }}
                className={`min-h-[48px] px-2 py-1.5 rounded-xl border flex flex-col items-center justify-center transition cursor-pointer ${
                  active
                    ? 'border-teal-600 bg-teal-50/80 dark:bg-teal-950/50 text-teal-800 dark:text-teal-200 ring-1 ring-teal-500'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-teal-400'
                }`}
              >
                <div className="inline-flex items-center gap-1 text-xs font-extrabold">
                  {gm.icon}
                  <span>{gm.label}</span>
                </div>
                <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                  {gm.sub}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Start CTA */}
      <button
        type="button"
        onClick={() => {
          hapticTap();
          onStart();
        }}
        className="w-full min-h-[48px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition cursor-pointer"
      >
        <Play className="w-4 h-4 fill-current" />
        <span>Training starten</span>
      </button>
    </div>
  );
};
