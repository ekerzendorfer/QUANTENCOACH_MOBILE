import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, QrCode, Smartphone, X } from 'lucide-react';
import { hapticTap } from '../utils/haptics';
import type {
  FocusFilter,
  LevelId,
  PracticeMode,
  TeacherPreset,
} from '../types/quantum';

interface TeacherPresetModalProps {
  open: boolean;
  currentPreset: TeacherPreset;
  canInstallPWA: boolean;
  isInstalledPWA: boolean;
  onInstallPWA: () => void;
  onApplyPreset: (preset: TeacherPreset) => void;
  onClose: () => void;
}

const MODE_OPTIONS: { id: PracticeMode; label: string }[] = [
  { id: 'mixed', label: 'Misch-Modus' },
  { id: 'build', label: 'Aufbau & Besetzen' },
  { id: 'bridge', label: 'PSE → Valenz' },
  { id: 'code', label: 'Quanten-Code & Fehler' },
];

const FOCUS_OPTIONS: { id: FocusFilter; label: string }[] = [
  { id: 'all', label: 'Alle der Stufe' },
  { id: 'main_groups', label: 'Nur Hauptgruppen' },
  { id: 'd_block', label: 'Nur d-Block (3d & 4d)' },
  { id: 'period5', label: 'Nur 5. Periode (Rb–Xe)' },
  { id: 'exceptions', label: 'Ausnahmen (Cr/Cu/Mo/Pd/Ag)' },
  { id: 'cations', label: 'Nur Kationen (inkl. Ag⁺, Cd²⁺)' },
];

export const TeacherPresetModal: React.FC<TeacherPresetModalProps> = ({
  open,
  currentPreset,
  canInstallPWA,
  isInstalledPWA,
  onInstallPWA,
  onApplyPreset,
  onClose,
}) => {
  const [level, setLevel] = useState<LevelId>(currentPreset.level);
  const [practiceMode, setPracticeMode] = useState<PracticeMode>(currentPreset.practiceMode);
  const [focus, setFocus] = useState<FocusFilter>(currentPreset.focus);
  const [qrSvg, setQrSvg] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      setLevel(currentPreset.level);
      setPracticeMode(currentPreset.practiceMode);
      setFocus(currentPreset.focus);
    }
  }, [open, currentPreset]);

  const shareUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const base = `${window.location.origin}${window.location.pathname}`;
    const params = new URLSearchParams();
    params.set('level', String(level));
    params.set('mode', practiceMode);
    if (focus !== 'all') params.set('focus', focus);
    return `${base}?${params.toString()}`;
  }, [level, practiceMode, focus]);

  useEffect(() => {
    if (!open || !shareUrl) return;
    let active = true;
    QRCode.toString(shareUrl, {
      type: 'svg',
      margin: 1,
      width: 180,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((svg) => {
        if (active) setQrSvg(svg);
      })
      .catch(() => {
        if (active) setQrSvg('');
      });
    return () => {
      active = false;
    };
  }, [open, shareUrl]);

  if (!open) return null;

  const handleCopy = async () => {
    hapticTap();
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-3"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4 shadow-xl no-select"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              Lehrkraft-Preset &amp; QR-Code
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
            Stufe
          </label>
          <div className="grid grid-cols-3 gap-2">
            {([1, 2, 3] as LevelId[]).map((lv) => (
              <button
                key={lv}
                type="button"
                onClick={() => setLevel(lv)}
                className={`min-h-[38px] rounded-xl border text-xs font-extrabold cursor-pointer ${
                  level === lv
                    ? 'border-indigo-600 bg-indigo-600 text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                Stufe {lv}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
            Modus
          </label>
          <div className="flex flex-wrap gap-1.5">
            {MODE_OPTIONS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setPracticeMode(m.id)}
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                  practiceMode === m.id
                    ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
            Themen-Fokus (optional)
          </label>
          <div className="flex flex-wrap gap-1.5">
            {FOCUS_OPTIONS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFocus(f.id)}
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                  focus === f.id
                    ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3 flex flex-col items-center gap-2.5">
          {qrSvg && (
            <div
              className="w-40 h-40 rounded-lg bg-white p-2 shadow-xs [&>svg]:w-full [&>svg]:h-full"
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
          )}
          <div className="w-full text-[10px] font-mono text-slate-500 dark:text-slate-400 break-all text-center px-1">
            {shareUrl}
          </div>
          <div className="w-full grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-teal-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Kopiert!' : 'Link kopieren'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                hapticTap();
                onApplyPreset({ level, practiceMode, focus });
                onClose();
              }}
              className="min-h-[40px] rounded-xl bg-indigo-600 text-white text-xs font-extrabold cursor-pointer"
            >
              Sofort anwenden
            </button>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <Smartphone className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <span>
              {isInstalledPWA
                ? 'Als Offline-App installiert'
                : 'Auf Homescreen installieren (100 % offline)'}
            </span>
          </div>
          {canInstallPWA && !isInstalledPWA && (
            <button
              type="button"
              onClick={onInstallPWA}
              className="shrink-0 px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Installieren</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
