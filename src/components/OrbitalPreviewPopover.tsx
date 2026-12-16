import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { BlockType, Spin } from '../types/chemistry';

export interface OrbitalPreviewTarget {
  subshellId: string; // e.g. '3d', '2p', '4s'
  n: number;
  l: number;
  block: BlockType;
  boxIndex: number;
  ml: number;
  spins: Spin[];
}

interface OrbitalPreviewPopoverProps {
  target: OrbitalPreviewTarget | null;
  onClose: () => void;
}

interface OrbitalSpec {
  key: 's' | 'px' | 'py' | 'pz' | 'dxy' | 'dxz' | 'dz2' | 'dyz' | 'dx2y2';
  symbolJSX: React.ReactNode;
  subtitle: string;
  note: string;
}

function getOrbitalSpec(n: number, block: BlockType, boxIndex: number): OrbitalSpec {
  if (block === 's') {
    return {
      key: 's',
      symbolJSX: (
        <>
          {n}s-Orbital
        </>
      ),
      subtitle: `${n}s – kugelsymmetrisch`,
      note: 'Ungerichtete Kugelform um den Atomkern (1 Raumrichtung).',
    };
  }

  if (block === 'p') {
    const pSpecs: OrbitalSpec[] = [
      {
        key: 'px',
        symbolJSX: (
          <>
            {n}p<sub>x</sub>-Orbital
          </>
        ),
        subtitle: `${n}pₓ – Hantel entlang der x-Achse`,
        note: '3 energetisch gleiche Raumrichtungen (pₓ, pᵧ, p_z).',
      },
      {
        key: 'py',
        symbolJSX: (
          <>
            {n}p<sub>y</sub>-Orbital
          </>
        ),
        subtitle: `${n}pᵧ – Hantel entlang der y-Achse`,
        note: '3 energetisch gleiche Raumrichtungen (pₓ, pᵧ, p_z).',
      },
      {
        key: 'pz',
        symbolJSX: (
          <>
            {n}p<sub>z</sub>-Orbital
          </>
        ),
        subtitle: `${n}p_z – Hantel entlang der z-Achse`,
        note: '3 energetisch gleiche Raumrichtungen (pₓ, pᵧ, p_z).',
      },
    ];
    return pSpecs[boxIndex] ?? pSpecs[0];
  }

  // d-block (5 boxes): middle box (index 2, ml=0) is ALWAYS d_z²!
  const dSpecs: OrbitalSpec[] = [
    {
      key: 'dxy',
      symbolJSX: (
        <>
          {n}d<sub>xy</sub>-Orbital
        </>
      ),
      subtitle: `${n}d_xy – Rosette zwischen x- und y-Achse`,
      note: '4 Kleeblatt-Lappen in der xy-Ebene mit alternierenden Phasen.',
    },
    {
      key: 'dxz',
      symbolJSX: (
        <>
          {n}d<sub>xz</sub>-Orbital
        </>
      ),
      subtitle: `${n}d_xz – Rosette zwischen x- und z-Achse`,
      note: '4 Kleeblatt-Lappen in der xz-Ebene mit alternierenden Phasen.',
    },
    {
      key: 'dz2',
      symbolJSX: (
        <>
          {n}d<sub>z²</sub>-Orbital
        </>
      ),
      subtitle: `${n}d_z² – Hantel entlang z + Äquator-Ring`,
      note: 'Charakteristische z-Hantel (+) mit ringförmigem Torus (−) in der xy-Ebene.',
    },
    {
      key: 'dyz',
      symbolJSX: (
        <>
          {n}d<sub>yz</sub>-Orbital
        </>
      ),
      subtitle: `${n}d_yz – Rosette zwischen y- und z-Achse`,
      note: '4 Kleeblatt-Lappen in der yz-Ebene mit alternierenden Phasen.',
    },
    {
      key: 'dx2y2',
      symbolJSX: (
        <>
          {n}d<sub>x²−y²</sub>-Orbital
        </>
      ),
      subtitle: `${n}d_x²−y² – Rosette direkt auf x- und y-Achse`,
      note: '4 Kleeblatt-Lappen exakt entlang der x- und y-Koordinatenachsen.',
    },
  ];
  return dSpecs[boxIndex] ?? dSpecs[2];
}

function formatOccupancy(spins: Spin[]): { text: string; isPauliWarning: boolean } {
  if (spins.length === 1) {
    return {
      text: spins[0] === 'up' ? '1 e⁻ (↑, ungepaart)' : '1 e⁻ (↓, ungepaart)',
      isPauliWarning: false,
    };
  }
  if (spins.length === 2) {
    if (spins[0] === spins[1]) {
      return {
        text: spins[0] === 'up' ? '2 e⁻ (↑↑, Pauli-Konflikt!)' : '2 e⁻ (↓↓, Pauli-Konflikt!)',
        isPauliWarning: true,
      };
    }
    return {
      text: '2 e⁻ (↑↓, gepaart)',
      isPauliWarning: false,
    };
  }
  return { text: '0 e⁻ (leer)', isPauliWarning: false };
}

/**
 * Clean 3D-projected scientific orbital SVG with thin x/y/z axes and two subtle phase colors (+ / −).
 */
const DetailedOrbitalSVG: React.FC<{ specKey: OrbitalSpec['key']; block: BlockType }> = ({
  specKey,
  block,
}) => {
  // Phase colors: Positive (+) richer block hue, Negative (−) softer complementary light phase
  const palette =
    block === 's'
      ? { posFill: '#4f46e5', posStroke: '#3730a3', negFill: '#a5b4fc', negStroke: '#6366f1' }
      : block === 'p'
        ? { posFill: '#0d9488', posStroke: '#115e59', negFill: '#99f6e4', negStroke: '#14b8a6' }
        : { posFill: '#d97706', posStroke: '#92400e', negFill: '#fde68a', negStroke: '#f59e0b' };

  // Center at (100, 92).
  // 3D Axes convention:
  // z-axis: vertical (100, 16) to (100, 168)
  // y-axis: horizontal-right-slight-up (26, 102) to (174, 82) -> actually keep y horizontal (20..180) and x diagonal forward-left (150,58) to (50,126) for instant textbook readability!
  return (
    <svg
      viewBox="0 0 200 184"
      className="w-[186px] h-[170px] mx-auto select-none overflow-visible"
      role="img"
      aria-label={`Orbitalform ${specKey}`}
    >
      <defs>
        <radialGradient id="sOrbGrad" cx="38%" cy="34%" r="62%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.88" />
          <stop offset="42%" stopColor="#818cf8" stopOpacity="0.52" />
          <stop offset="100%" stopColor="#4f46e5" stopOpacity="0.82" />
        </radialGradient>
        <linearGradient id="lobePos" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={palette.posFill} stopOpacity="0.72" />
          <stop offset="100%" stopColor={palette.posFill} stopOpacity="0.32" />
        </linearGradient>
        <linearGradient id="lobeNeg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={palette.negFill} stopOpacity="0.82" />
          <stop offset="100%" stopColor={palette.negFill} stopOpacity="0.38" />
        </linearGradient>
      </defs>

      {/* Thin 3D Coordinate Axes (x, y, z) */}
      <g className="stroke-slate-300 dark:stroke-slate-600" strokeWidth="1.15" strokeLinecap="round">
        {/* z-axis (vertical) */}
        <line x1="100" y1="168" x2="100" y2="16" />
        {/* y-axis (horizontal) */}
        <line x1="20" y1="92" x2="180" y2="92" />
        {/* x-axis (depth diagonal: back-right to front-left) */}
        <line x1="146" y1="54" x2="54" y2="130" strokeDasharray="3 2.5" />
      </g>

      {/* Axis labels */}
      <g className="fill-slate-400 dark:fill-slate-500 font-mono text-[10px] font-semibold">
        <text x="106" y="21">z</text>
        <text x="181" y="95">y</text>
        <text x="43" y="138">x</text>
      </g>

      {/* === s-ORBITAL (Spherical Symmetry) === */}
      {specKey === 's' && (
        <g>
          <circle
            cx="100"
            cy="92"
            r="46"
            fill="url(#sOrbGrad)"
            stroke={palette.posStroke}
            strokeWidth="1.6"
          />
          {/* Subtle 3D equator hint */}
          <ellipse
            cx="100"
            cy="92"
            rx="46"
            ry="13"
            fill="none"
            stroke={palette.posStroke}
            strokeOpacity="0.35"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          <text
            x="116"
            y="78"
            className="fill-indigo-950 dark:fill-white font-mono text-[11px] font-bold"
          >
            +
          </text>
        </g>
      )}

      {/* === p_z ORBITAL (Dumbbell along vertical z-axis) === */}
      {specKey === 'pz' && (
        <g>
          <path
            d="M 100 92 C 74 62, 74 28, 100 28 C 126 28, 126 62, 100 92 Z"
            fill="url(#lobePos)"
            stroke={palette.posStroke}
            strokeWidth="1.5"
          />
          <path
            d="M 100 92 C 74 122, 74 156, 100 156 C 126 156, 126 122, 100 92 Z"
            fill="url(#lobeNeg)"
            stroke={palette.negStroke}
            strokeWidth="1.5"
          />
          <text x="96.5" y="55" className="fill-teal-950 dark:fill-teal-50 font-mono text-[11px] font-bold">+</text>
          <text x="96.5" y="138" className="fill-teal-900 dark:fill-teal-100 font-mono text-[11px] font-bold">−</text>
        </g>
      )}

      {/* === p_y ORBITAL (Dumbbell along horizontal y-axis) === */}
      {specKey === 'py' && (
        <g>
          <path
            d="M 100 92 C 130 66, 166 66, 166 92 C 166 118, 130 118, 100 92 Z"
            fill="url(#lobePos)"
            stroke={palette.posStroke}
            strokeWidth="1.5"
          />
          <path
            d="M 100 92 C 70 66, 34 66, 34 92 C 34 118, 70 118, 100 92 Z"
            fill="url(#lobeNeg)"
            stroke={palette.negStroke}
            strokeWidth="1.5"
          />
          <text x="139" y="96" className="fill-teal-950 dark:fill-teal-50 font-mono text-[11px] font-bold">+</text>
          <text x="53" y="96" className="fill-teal-900 dark:fill-teal-100 font-mono text-[11px] font-bold">−</text>
        </g>
      )}

      {/* === p_x ORBITAL (Dumbbell along diagonal depth x-axis) === */}
      {specKey === 'px' && (
        <g transform="rotate(50 100 92)">
          <path
            d="M 100 92 C 76 120, 76 152, 100 152 C 124 152, 124 120, 100 92 Z"
            fill="url(#lobePos)"
            stroke={palette.posStroke}
            strokeWidth="1.5"
          />
          <path
            d="M 100 92 C 76 64, 76 32, 100 32 C 124 32, 124 64, 100 92 Z"
            fill="url(#lobeNeg)"
            stroke={palette.negStroke}
            strokeWidth="1.5"
          />
        </g>
      )}

      {/* === d_z² ORBITAL (Dumbbell along z-axis + Equatorial Torus Ring!) === */}
      {specKey === 'dz2' && (
        <g>
          {/* Back half of equatorial torus (behind z-axis) */}
          <path
            d="M 60 92 A 40 14 0 0 1 140 92"
            fill="none"
            stroke={palette.negStroke}
            strokeWidth="13"
            strokeLinecap="round"
            opacity="0.55"
          />
          {/* Top (+) and Bottom (+) z-lobes */}
          <path
            d="M 100 92 C 78 64, 78 28, 100 28 C 122 28, 122 64, 100 92 Z"
            fill="url(#lobePos)"
            stroke={palette.posStroke}
            strokeWidth="1.5"
          />
          <path
            d="M 100 92 C 78 120, 78 156, 100 156 C 122 156, 122 120, 100 92 Z"
            fill="url(#lobePos)"
            stroke={palette.posStroke}
            strokeWidth="1.5"
          />
          {/* Front half of equatorial torus (− phase ring) */}
          <path
            d="M 60 92 A 40 14 0 0 0 140 92"
            fill="none"
            stroke={palette.negFill}
            strokeWidth="14"
            strokeLinecap="round"
          />
          <path
            d="M 60 92 A 40 14 0 0 0 140 92"
            fill="none"
            stroke={palette.negStroke}
            strokeWidth="1.5"
          />
          <ellipse
            cx="100"
            cy="92"
            rx="46"
            ry="19"
            fill="none"
            stroke={palette.negStroke}
            strokeWidth="1.2"
            strokeOpacity="0.65"
          />
          <text x="96.5" y="54" className="fill-amber-950 dark:fill-amber-50 font-mono text-[11px] font-bold">+</text>
          <text x="96.5" y="139" className="fill-amber-950 dark:fill-amber-50 font-mono text-[11px] font-bold">+</text>
          <text x="131" y="101" className="fill-amber-900 dark:fill-amber-200 font-mono text-[10px] font-bold">−</text>
        </g>
      )}

      {/* === d_yz ORBITAL (4 lobes in yz-plane, 45° between y & z) === */}
      {specKey === 'dyz' && (
        <g>
          {[45, 225].map((deg) => (
            <path
              key={deg}
              d="M 100 92 C 84 65, 84 36, 100 36 C 116 36, 116 65, 100 92 Z"
              transform={`rotate(${deg} 100 92)`}
              fill="url(#lobePos)"
              stroke={palette.posStroke}
              strokeWidth="1.5"
            />
          ))}
          {[135, 315].map((deg) => (
            <path
              key={deg}
              d="M 100 92 C 84 65, 84 36, 100 36 C 116 36, 116 65, 100 92 Z"
              transform={`rotate(${deg} 100 92)`}
              fill="url(#lobeNeg)"
              stroke={palette.negStroke}
              strokeWidth="1.5"
            />
          ))}
        </g>
      )}

      {/* === d_xz ORBITAL (4 lobes tilted in xz-depth plane) === */}
      {specKey === 'dxz' && (
        <g transform="translate(100 92) scale(0.76 1) translate(-100 -92)">
          {[32, 212].map((deg) => (
            <path
              key={deg}
              d="M 100 92 C 84 64, 84 34, 100 34 C 116 34, 116 64, 100 92 Z"
              transform={`rotate(${deg} 100 92)`}
              fill="url(#lobePos)"
              stroke={palette.posStroke}
              strokeWidth="1.6"
            />
          ))}
          {[148, 328].map((deg) => (
            <path
              key={deg}
              d="M 100 92 C 84 64, 84 34, 100 34 C 116 34, 116 64, 100 92 Z"
              transform={`rotate(${deg} 100 92)`}
              fill="url(#lobeNeg)"
              stroke={palette.negStroke}
              strokeWidth="1.6"
            />
          ))}
        </g>
      )}

      {/* === d_xy ORBITAL (4 lobes in horizontal xy-plane between x & y) === */}
      {specKey === 'dxy' && (
        <g transform="translate(100 92) scale(1 0.56) translate(-100 -92)">
          {[22, 202].map((deg) => (
            <path
              key={deg}
              d="M 100 92 C 82 60, 82 28, 100 28 C 118 28, 118 60, 100 92 Z"
              transform={`rotate(${deg} 100 92)`}
              fill="url(#lobePos)"
              stroke={palette.posStroke}
              strokeWidth="1.8"
            />
          ))}
          {[112, 292].map((deg) => (
            <path
              key={deg}
              d="M 100 92 C 82 60, 82 28, 100 28 C 118 28, 118 60, 100 92 Z"
              transform={`rotate(${deg} 100 92)`}
              fill="url(#lobeNeg)"
              stroke={palette.negStroke}
              strokeWidth="1.8"
            />
          ))}
        </g>
      )}

      {/* === d_x²-y² ORBITAL (4 lobes directly ON x and y axes) === */}
      {specKey === 'dx2y2' && (
        <g>
          {/* Lobes along horizontal y-axis (+) */}
          {[90, 270].map((deg) => (
            <path
              key={deg}
              d="M 100 92 C 85 65, 85 34, 100 34 C 115 34, 115 65, 100 92 Z"
              transform={`rotate(${deg} 100 92)`}
              fill="url(#lobePos)"
              stroke={palette.posStroke}
              strokeWidth="1.5"
            />
          ))}
          {/* Lobes along diagonal x-axis (−) */}
          {[50, 230].map((deg) => (
            <path
              key={deg}
              d="M 100 92 C 86 68, 86 42, 100 42 C 114 42, 114 68, 100 92 Z"
              transform={`rotate(${deg} 100 92)`}
              fill="url(#lobeNeg)"
              stroke={palette.negStroke}
              strokeWidth="1.5"
            />
          ))}
        </g>
      )}

      {/* Nucleus dot */}
      <circle cx="100" cy="92" r="3" className="fill-slate-800 dark:fill-slate-100" />
    </svg>
  );
};

export const OrbitalPreviewPopover: React.FC<OrbitalPreviewPopoverProps> = ({
  target,
  onClose,
}) => {
  useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [target, onClose]);

  if (!target) return null;

  const spec = getOrbitalSpec(target.n, target.block, target.boxIndex);
  const occ = formatOccupancy(target.spins);

  const accentText =
    target.block === 's'
      ? 'text-[#4f46e5] dark:text-indigo-400'
      : target.block === 'p'
        ? 'text-[#0d9488] dark:text-teal-400'
        : 'text-[#d97706] dark:text-amber-400';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 backdrop-blur-[2px] p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Orbitalform-Vorschau"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[310px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131c31] shadow-xl p-4 relative"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Vorschau schließen"
          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Title */}
        <div className="pr-7">
          <div className={`text-base font-extrabold leading-tight ${accentText}`}>
            {spec.symbolJSX}
          </div>
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
            {spec.subtitle}
          </div>
        </div>

        {/* Scientific Inline SVG Sketch */}
        <div className="my-2 rounded-xl bg-slate-50/90 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800 py-1.5">
          <DetailedOrbitalSVG specKey={spec.key} block={target.block} />
          <div className="flex items-center justify-center gap-3 text-[10px] text-slate-400 dark:text-slate-500 pb-0.5">
            <span>Phasen der Wellenfunktion:</span>
            <span className="font-mono font-bold text-slate-600 dark:text-slate-300">dunkel (+) / hell (−)</span>
          </div>
        </div>

        {/* Metadata strip */}
        <div className="grid grid-cols-2 gap-1.5 text-xs">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-100 dark:border-slate-800 px-2.5 py-1.5">
            <div className="text-[10px] text-slate-400">Besetzung</div>
            <div
              className={`font-mono font-bold text-[11px] ${
                occ.isPauliWarning
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-800 dark:text-slate-100'
              }`}
            >
              {occ.text}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-100 dark:border-slate-800 px-2.5 py-1.5">
            <div className="text-[10px] text-slate-400">Quantenzahlen</div>
            <div className="font-mono font-bold text-[11px] text-slate-800 dark:text-slate-100">
              n = {target.n} · l = {target.l} · mₗ = {target.ml > 0 ? `+${target.ml}` : target.ml}
            </div>
          </div>
        </div>

        <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
          {spec.note}
        </p>
      </div>
    </div>
  );
};
