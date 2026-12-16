import React from 'react';
import { BlockType } from '../types/chemistry';

interface OrbitalShapeSVGProps {
  block: BlockType;
  size?: number;
}

export const OrbitalShapeSVG: React.FC<OrbitalShapeSVGProps> = ({ block, size = 48 }) => {
  if (block === 's') {
    return (
      <svg width={size} height={size} viewBox="0 0 60 60" aria-label="s-Orbital Kugelform" className="shrink-0">
        <line x1="30" y1="6" x2="30" y2="54" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1" />
        <line x1="6" y1="30" x2="54" y2="30" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1" />
        <circle cx="30" cy="30" r="16" fill="#4f46e5" fillOpacity="0.24" stroke="#4f46e5" strokeWidth="2" />
        <circle cx="25" cy="24" r="4" fill="#ffffff" fillOpacity="0.55" />
      </svg>
    );
  }

  if (block === 'p') {
    return (
      <svg width={size} height={size} viewBox="0 0 60 60" aria-label="p-Orbital Hantelform" className="shrink-0">
        <line x1="30" y1="6" x2="30" y2="54" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1" />
        <line x1="6" y1="30" x2="54" y2="30" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1" />
        <path
          d="M 30 30 C 18 14, 16 8, 30 8 C 44 8, 42 14, 30 30 Z"
          fill="#0d9488"
          fillOpacity="0.32"
          stroke="#0d9488"
          strokeWidth="1.8"
        />
        <path
          d="M 30 30 C 18 46, 16 52, 30 52 C 44 52, 42 46, 30 30 Z"
          fill="#0d9488"
          fillOpacity="0.14"
          stroke="#0d9488"
          strokeWidth="1.8"
        />
        <circle cx="30" cy="30" r="2.2" fill="#0d9488" />
      </svg>
    );
  }

  // d-orbital cloverleaf
  return (
    <svg width={size} height={size} viewBox="0 0 60 60" aria-label="d-Orbital Kleeblattform" className="shrink-0">
      <line x1="30" y1="6" x2="30" y2="54" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1" />
      <line x1="6" y1="30" x2="54" y2="30" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1" />
      {[45, 135, 225, 315].map((deg, i) => (
        <path
          key={deg}
          d="M 30 30 C 21 17, 21 10, 30 10 C 39 10, 39 17, 30 30 Z"
          transform={`rotate(${deg} 30 30)`}
          fill="#d97706"
          fillOpacity={i % 2 === 0 ? 0.34 : 0.14}
          stroke="#d97706"
          strokeWidth="1.6"
        />
      ))}
      <circle cx="30" cy="30" r="2.2" fill="#d97706" />
    </svg>
  );
};
