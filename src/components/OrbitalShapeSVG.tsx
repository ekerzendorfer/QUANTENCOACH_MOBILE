import React from 'react';
import type { BlockType } from '../types/quantum';

interface OrbitalShapeSVGProps {
  subshell: string;
  block: BlockType;
  boxIndex: number;
}

export function getOrbitalMeta(
  subshell: string,
  block: BlockType,
  boxIndex: number
): { label: string; subtitle: string; ml: string } {
  if (block === 's') {
    return {
      label: `${subshell} – kugelsymmetrisch`,
      subtitle: '1 Raumrichtung (keine Knotenebene durch den Kern)',
      ml: '0',
    };
  }
  if (block === 'p') {
    const names = [`${subshell}ₓ`, `${subshell}_y`, `${subshell}_z`];
    const mls = ['−1', '0', '+1'];
    return {
      label: `${names[boxIndex] ?? subshell} – Hantelform`,
      subtitle: '3 energetisch gleiche Raumrichtungen (x, y, z)',
      ml: mls[boxIndex] ?? '0',
    };
  }
  const dNames = [
    `${subshell}_xy`,
    `${subshell}_xz`,
    `${subshell}_yz`,
    `${subshell}_x²−y²`,
    `${subshell}_z²`,
  ];
  const dMls = ['−2', '−1', '0', '+1', '+2'];
  const isDz2 = boxIndex === 4;
  return {
    label: `${dNames[boxIndex] ?? subshell} – ${isDz2 ? 'Hantel mit Ring' : 'Kleeblatt-Rosette'}`,
    subtitle: '5 energetisch gleiche d-Orbitale (4 Rosetten + 1 d_z²)',
    ml: dMls[boxIndex] ?? '0',
  };
}

export const OrbitalShapeSVG: React.FC<OrbitalShapeSVGProps> = ({
  subshell,
  block,
  boxIndex,
}) => {
  const posFill = block === 's' ? '#4f46e5' : block === 'p' ? '#0d9488' : '#d97706';
  const negFill = block === 's' ? '#a5b4fc' : block === 'p' ? '#99f6e4' : '#fde68a';
  const strokeCol = block === 's' ? '#3730a3' : block === 'p' ? '#115e59' : '#92400e';

  return (
    <svg viewBox="0 0 180 156" className="w-44 h-36 mx-auto">
      <defs>
        <radialGradient id={`s-grad-${subshell}`} cx="38%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#c7d2fe" />
          <stop offset="55%" stopColor="#4f46e5" />
          <stop offset="100%" stopColor="#312e81" />
        </radialGradient>
      </defs>

      {/* Thin 3D coordinate axes (x, y, z) */}
      <g className="stroke-slate-300 dark:stroke-slate-600" strokeWidth="1.2">
        {/* z vertical */}
        <line x1="90" y1="14" x2="90" y2="142" />
        {/* x horizontal */}
        <line x1="20" y1="78" x2="160" y2="78" />
        {/* y diagonal perspective */}
        <line x1="44" y1="118" x2="136" y2="38" strokeDasharray="3 3" />
      </g>
      <g className="fill-slate-400 dark:fill-slate-500" fontSize="10" fontWeight="700">
        <text x="95" y="21">z</text>
        <text x="154" y="72">x</text>
        <text x="137" y="42">y</text>
      </g>

      {/* s-Orbital (1s..5s): Sphere */}
      {block === 's' && (
        <g>
          <circle
            cx="90"
            cy="78"
            r="38"
            fill={`url(#s-grad-${subshell})`}
            fillOpacity="0.88"
            stroke={strokeCol}
            strokeWidth="1.6"
          />
          <text x="90" y="81" textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="800">
            +
          </text>
        </g>
      )}

      {/* p-Orbitals (2p..5p): 3 dumbbells along x, y, z */}
      {block === 'p' && boxIndex === 0 && (
        // p_x along horizontal x-axis
        <g>
          <ellipse cx="56" cy="78" rx="30" ry="17" fill={negFill} stroke={strokeCol} strokeWidth="1.5" fillOpacity="0.9" />
          <ellipse cx="124" cy="78" rx="30" ry="17" fill={posFill} stroke={strokeCol} strokeWidth="1.5" fillOpacity="0.88" />
          <text x="56" y="82" textAnchor="middle" fill={strokeCol} fontSize="12" fontWeight="800">−</text>
          <text x="124" y="82" textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="800">+</text>
        </g>
      )}

      {block === 'p' && boxIndex === 1 && (
        // p_y along diagonal y-axis
        <g transform="rotate(-40 90 78)">
          <ellipse cx="58" cy="78" rx="28" ry="16" fill={negFill} stroke={strokeCol} strokeWidth="1.5" fillOpacity="0.9" />
          <ellipse cx="122" cy="78" rx="28" ry="16" fill={posFill} stroke={strokeCol} strokeWidth="1.5" fillOpacity="0.88" />
          <text x="58" y="82" textAnchor="middle" fill={strokeCol} fontSize="12" fontWeight="800">−</text>
          <text x="122" y="82" textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="800">+</text>
        </g>
      )}

      {block === 'p' && boxIndex === 2 && (
        // p_z along vertical z-axis
        <g>
          <ellipse cx="90" cy="44" rx="17" ry="30" fill={posFill} stroke={strokeCol} strokeWidth="1.5" fillOpacity="0.88" />
          <ellipse cx="90" cy="112" rx="17" ry="30" fill={negFill} stroke={strokeCol} strokeWidth="1.5" fillOpacity="0.9" />
          <text x="90" y="48" textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="800">+</text>
          <text x="90" y="116" textAnchor="middle" fill={strokeCol} fontSize="12" fontWeight="800">−</text>
        </g>
      )}

      {/* d-Orbitals (3d, 4d): 4 cloverleaf rosettes + 1 d_z^2 */}
      {block === 'd' && boxIndex < 4 && (
        <g
          transform={
            boxIndex === 3
              ? 'rotate(0 90 78)' // d_x2-y2 aligned on axes
              : boxIndex === 0
                ? 'rotate(45 90 78)' // d_xy diagonal
                : boxIndex === 1
                  ? 'rotate(32 90 78)' // d_xz
                  : 'rotate(-32 90 78)' // d_yz
          }
        >
          {/* 4 alternating-phase lobes */}
          <ellipse cx="118" cy="78" rx="24" ry="12" fill={posFill} stroke={strokeCol} strokeWidth="1.4" fillOpacity="0.88" />
          <ellipse cx="62" cy="78" rx="24" ry="12" fill={posFill} stroke={strokeCol} strokeWidth="1.4" fillOpacity="0.88" />
          <ellipse cx="90" cy="50" rx="12" ry="24" fill={negFill} stroke={strokeCol} strokeWidth="1.4" fillOpacity="0.92" />
          <ellipse cx="90" cy="106" rx="12" ry="24" fill={negFill} stroke={strokeCol} strokeWidth="1.4" fillOpacity="0.92" />
          <text x="118" y="82" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="800">+</text>
          <text x="62" y="82" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="800">+</text>
          <text x="90" y="54" textAnchor="middle" fill={strokeCol} fontSize="10" fontWeight="800">−</text>
          <text x="90" y="110" textAnchor="middle" fill={strokeCol} fontSize="10" fontWeight="800">−</text>
        </g>
      )}

      {block === 'd' && boxIndex === 4 && (
        // d_z^2: vertical dumbbell + equatorial torus ring
        <g>
          <ellipse cx="90" cy="43" rx="15" ry="29" fill={posFill} stroke={strokeCol} strokeWidth="1.5" fillOpacity="0.88" />
          <ellipse cx="90" cy="113" rx="15" ry="29" fill={posFill} stroke={strokeCol} strokeWidth="1.5" fillOpacity="0.88" />
          <ellipse cx="90" cy="78" rx="34" ry="11" fill={negFill} stroke={strokeCol} strokeWidth="1.5" fillOpacity="0.88" />
          <ellipse cx="90" cy="78" rx="14" ry="4.5" className="fill-white dark:fill-slate-900" stroke={strokeCol} strokeWidth="1" />
          <text x="90" y="47" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="800">+</text>
          <text x="90" y="117" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="800">+</text>
          <text x="116" y="81" textAnchor="middle" fill={strokeCol} fontSize="10" fontWeight="800">−</text>
        </g>
      )}

      {/* Nucleus center point */}
      <circle cx="90" cy="78" r="3" className="fill-slate-800 dark:fill-white" />
    </svg>
  );
};
