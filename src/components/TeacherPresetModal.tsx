import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, QrCode, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { DifficultyLevel, FocusFilter, PracticeMode } from '../types/chemistry';
import { haptics } from '../utils/haptics';

interface TeacherPresetModalProps {
  open: boolean;
  initialLevel: DifficultyLevel;
  initialMode: PracticeMode;
  initialFocus: FocusFilter;
  onApplyPreset: (level: DifficultyLevel, mode: PracticeMode, focus: FocusFilter) => void;
  onClose: () => void;
}

export const TeacherPresetModal: React.FC<TeacherPresetModalProps> = ({
  open,
  initialLevel,
  initialMode,
  initialFocus,
  onApplyPreset,
  onClose,
}) => {
  const [level, setLevel] = useState<DifficultyLevel>(initialLevel);
  const [mode, setMode] = useState<PracticeMode>(initialMode);
  const [focus, setFocus] = useState<FocusFilter>(initialFocus);
  const [qrSvg, setQrSvg] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  useEffect(() => {
    if (open) {
      setLevel(initialLevel);
      setMode(initialMode);
      setFocus(initialFocus);
    }
  }, [open, initialLevel, initialMode, initialFocus]);

  // Keep focus coherent with level
  const effectiveFocus: FocusFilter =
    level === 1 && (focus === 'd_block' || focus === 'cations')
      ? 'all'
      : level === 2 && focus === 'cations'
        ? 'all'
        : focus;

  const presetUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const base = `${window.location.origin}${window.location.pathname}`;
    const params = new URLSearchParams();
    params.set('level', String(level));
    params.set('mode', mode);
    if (effectiveFocus !== 'all') params.set('focus', effectiveFocus);
    return `${base}?${params.toString()}`;
  }, [level, mode, effectiveFocus]);

  // Generate 100% offline QR code SVG inside browser
  useEffect(() => {
    if (!open || !presetUrl) return;
    let active = true;
    QRCode.toString(presetUrl, {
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
  }, [open, presetUrl]);

  if (!open) return null;

  const handleCopyUrl = async () => {
    haptics.tap();
    try {
      await navigator.clipboard.writeText(presetUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleDownloadQR = () => {
    if (!qrSvg) return;
    haptics.tap();
    const blob = new Blob([qrSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quanten-coach-stufe${level}-${mode}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Lehrkraft-Preset und Einstellungen"
    >
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#131c31] border border-slate-200 dark:border-slate-800 max-h-[90dvh] flex flex-col overflow-hidden shadow-xl">
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <QrCode className="w-4 h-4 text-[#4f46e5]" />
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Lehrkraft-Preset &amp; App-Optionen
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 overflow-y-auto flex flex-col gap-3.5 text-xs">
          <p className="text-slate-500 dark:text-slate-400 leading-snug">
            Erstelle einen Direktlink samt Offline-QR-Code für Arbeitsblätter, Beamer oder Moodle. Schüler starten sofort in der gewählten Einstellung.
          </p>

          {/* Level */}
          <div>
            <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
              Stufe
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {([1, 2, 3] as DifficultyLevel[]).map((lv) => (
                <button
                  key={lv}
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    setLevel(lv);
                  }}
                  className={`min-h-[38px] rounded-xl border font-bold ${
                    level === lv
                      ? 'bg-[#4f46e5] border-[#4f46e5] text-white'
                      : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  Stufe {lv}
                </button>
              ))}
            </div>
          </div>

          {/* Mode */}
          <div>
            <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
              Übungsmodus
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'aufbau', label: 'Aufbau & Besetzen' },
                  { id: 'pse_bridge', label: 'PSE-Brücke' },
                  { id: 'quantum_debug', label: 'Quanten-Code / Fehler' },
                  { id: 'mixed', label: 'Misch-Modus' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    setMode(m.id);
                  }}
                  className={`min-h-[38px] px-2 rounded-xl border font-bold ${
                    mode === m.id
                      ? 'bg-[#0d9488] border-[#0d9488] text-white'
                      : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Optional Focus */}
          <div>
            <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
              Optionaler Fokus
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'all', label: 'Alle der Stufe', enabled: true },
                  { id: 'main_groups', label: 'Nur Hauptgruppen', enabled: true },
                  { id: 'd_block', label: 'Nur d-Block', enabled: level >= 2 },
                  { id: 'cations', label: 'Nur Kationen', enabled: level === 3 },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  disabled={!f.enabled}
                  onClick={() => {
                    haptics.tap();
                    setFocus(f.id);
                  }}
                  className={`min-h-[36px] px-2 rounded-xl border font-bold disabled:opacity-35 ${
                    effectiveFocus === f.id
                      ? 'bg-[#d97706] border-[#d97706] text-white'
                      : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Offline QR Code Preview */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 p-3 flex flex-col items-center gap-2">
            {qrSvg ? (
              <div
                className="bg-white p-2 rounded-xl shadow-xs"
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
            ) : (
              <div className="w-[180px] h-[180px] rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
            )}

            <div className="w-full text-[10px] font-mono text-slate-500 dark:text-slate-400 break-all text-center px-1">
              {presetUrl}
            </div>

            <div className="grid grid-cols-2 gap-2 w-full">
              <button
                type="button"
                onClick={handleCopyUrl}
                className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131c31] font-bold text-slate-800 dark:text-slate-100 flex items-center justify-center gap-1.5"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Kopiert!' : 'Link kopieren'}
              </button>
              <button
                type="button"
                onClick={handleDownloadQR}
                className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131c31] font-bold text-slate-800 dark:text-slate-100 flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                QR als SVG
              </button>
            </div>
          </div>

          {/* PWA Install Section inside Settings */}
          {!isInstalled && (isInstallable || isIOS) && (
            <div className="rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/70 dark:bg-indigo-950/40 p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-indigo-950 dark:text-indigo-200">
                  <Smartphone className="w-4 h-4 text-[#4f46e5]" />
                  Als Offline-App installieren
                </div>
                {isInstallable ? (
                  <button
                    type="button"
                    onClick={install}
                    className="px-3 py-1.5 rounded-lg bg-[#4f46e5] text-white font-bold text-xs whitespace-nowrap"
                  >
                    Installieren
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowIOSGuide((v) => !v)}
                    className="px-3 py-1.5 rounded-lg bg-[#4f46e5] text-white font-bold text-xs whitespace-nowrap"
                  >
                    iOS-Anleitung
                  </button>
                )}
              </div>
              {showIOSGuide && (
                <p className="text-[11px] text-indigo-900 dark:text-indigo-200 leading-snug">
                  1. Tippe in Safari unten auf <strong>Teilen</strong>. <br />
                  2. Wähle <strong>Zum Home-Bildschirm</strong>.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer CTA */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex gap-2">
          <button
            type="button"
            onClick={() => {
              haptics.success();
              onApplyPreset(level, mode, effectiveFocus);
              onClose();
            }}
            className="w-full min-h-[44px] rounded-xl bg-[#4f46e5] text-white font-bold text-sm"
          >
            Preset jetzt übernehmen
          </button>
        </div>
      </div>
    </div>
  );
};
