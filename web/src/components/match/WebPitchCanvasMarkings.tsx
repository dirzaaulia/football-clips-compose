'use client';

import React from 'react';

export default function WebPitchCanvasMarkings() {
  return (
    <>
      {Array.from({ length: 9 }).map((_, i) => (
        <rect
          key={i}
          x={i * 11.66}
          y={0}
          width={11.66}
          height={68}
          fill={i % 2 === 0 ? '#0B0C10' : '#111318'}
        />
      ))}

      <g stroke="rgba(255,255,255,0.22)" strokeWidth="0.6" fill="none">
        <rect x="2" y="2" width="101" height="64" rx="2" />
        <line x1="52.5" y1="2" x2="52.5" y2="66" />
        <circle cx="52.5" cy="34" r="9.15" />
        <circle cx="52.5" cy="34" r="0.6" fill="rgba(255,255,255,0.8)" />
        <rect
          x="69.3"
          y="23.3"
          width="17.2"
          height="21.4"
          fill="rgba(223,255,0,0.04)"
          stroke="rgba(223,255,0,0.3)"
          strokeWidth="0.4"
          strokeDasharray="1.5,1"
        />

        {/* Left & Right Penalty Areas */}
        <rect x="2" y="13.84" width="16.5" height="40.32" />
        <rect x="2" y="24.84" width="5.5" height="18.32" />
        <circle cx="13" cy="34" r="0.5" fill="rgba(255,255,255,0.8)" />
        <path d="M 18.5 27.5 A 9.15 9.15 0 0 1 18.5 40.5" />

        <rect x="86.5" y="13.84" width="16.5" height="40.32" />
        <rect x="97.5" y="24.84" width="5.5" height="18.32" />
        <circle cx="92" cy="34" r="0.5" fill="rgba(255,255,255,0.8)" />
        <path d="M 86.5 27.5 A 9.15 9.15 0 0 0 86.5 40.5" />

        {/* Corner Arcs */}
        <path d="M 2 3.5 A 1.5 1.5 0 0 0 3.5 2" />
        <path d="M 2 64.5 A 1.5 1.5 0 0 1 3.5 66" />
        <path d="M 103 3.5 A 1.5 1.5 0 0 1 101.5 2" />
        <path d="M 103 64.5 A 1.5 1.5 0 0 0 101.5 66" />
      </g>
    </>
  );
}
