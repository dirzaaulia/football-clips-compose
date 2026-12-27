'use client';

import React from 'react';

export default function WebPitchCanvasMarkings() {
  return (
    <>
      {Array.from({ length: 10 }).map((_, i) => (
        <rect
          key={i}
          x={i * 10.5}
          y={0}
          width={10.55}
          height={68}
          fill={i % 2 === 0 ? '#0C1110' : '#101815'}
        />
      ))}

      <g stroke="rgba(255,255,255,0.25)" strokeWidth="0.55" fill="none">
        <rect x="2" y="2" width="101" height="64" rx="1.2" />
        <line x1="52.5" y1="2" x2="52.5" y2="66" />
        <circle cx="52.5" cy="34" r="9.15" />
        <circle cx="52.5" cy="34" r="0.6" fill="rgba(255,255,255,0.8)" />

        {/* Left & Right Penalty Areas, 6-Yard Boxes, Spots & Exact D-Arcs */}
        <rect x="2" y="13.84" width="16.5" height="40.32" />
        <rect x="2" y="24.84" width="5.5" height="18.32" />
        <circle cx="13" cy="34" r="0.5" fill="rgba(255,255,255,0.85)" />
        <path d="M 18.5 26.69 A 9.15 9.15 0 0 1 18.5 41.31" />

        <rect x="86.5" y="13.84" width="16.5" height="40.32" />
        <rect x="97.5" y="24.84" width="5.5" height="18.32" />
        <circle cx="92" cy="34" r="0.5" fill="rgba(255,255,255,0.85)" />
        <path d="M 86.5 26.69 A 9.15 9.15 0 0 0 86.5 41.31" />

        {/* Subtle Goal Nets */}
        <rect x="0.4" y="30.34" width="1.6" height="7.32" stroke="rgba(255,255,255,0.3)" strokeWidth="0.45" />
        <rect x="103" y="30.34" width="1.6" height="7.32" stroke="rgba(255,255,255,0.3)" strokeWidth="0.45" />

        {/* Corner Arcs */}
        <path d="M 2 3.2 A 1.2 1.2 0 0 0 3.2 2" />
        <path d="M 2 64.8 A 1.2 1.2 0 0 1 3.2 66" />
        <path d="M 103 3.2 A 1.2 1.2 0 0 1 101.8 2" />
        <path d="M 103 64.8 A 1.2 1.2 0 0 0 101.8 66" />
      </g>
    </>
  );
}

