'use client';

import React from 'react';
import { ZoneControlDto } from '@/lib/tactics-client';

interface WebPitchZoneControlOverlayProps {
  zoneControl: ZoneControlDto;
  homeColor: string;
  awayColor: string;
}

export default function WebPitchZoneControlOverlay({
  zoneControl,
  homeColor,
  awayColor,
}: WebPitchZoneControlOverlayProps) {
  if (!zoneControl.available || zoneControl.cells.length === 0) {
    return (
      <g>
        <rect x="20" y="24" width="65" height="20" rx="3" fill="rgba(10,12,16,0.88)" stroke="rgba(255,255,255,0.16)" strokeWidth="0.4" />
        <text x="52.5" y="32.5" textAnchor="middle" fill="#E2E8F0" fontSize="3.1" fontWeight="700">
          Territorial Pitch Control Unavailable
        </text>
        <text x="52.5" y="38.2" textAnchor="middle" fill="#94A3B8" fontSize="2.2">
          Zone shares appear automatically when at least 10 match events include pitch positions.
        </text>
      </g>
    );
  }

  const colW = 101 / 6;
  const rowH = 64 / 3;

  return (
    <g>
      {zoneControl.cells.map((cell) => {
        const x = 2 + cell.col * colW;
        const y = 2 + cell.row * rowH;
        const homeDom = cell.home_share >= 50;
        const intensity = Math.min(0.46, Math.abs(cell.home_share - 50) / 110 + 0.08);
        const fill = cell.events_count === 0 ? 'rgba(255,255,255,0.02)' : homeDom ? homeColor : awayColor;

        return (
          <g key={`${cell.col}-${cell.row}`}>
            <rect
              x={x + 0.3}
              y={y + 0.3}
              width={colW - 0.6}
              height={rowH - 0.6}
              rx="1.2"
              fill={fill}
              fillOpacity={cell.events_count === 0 ? 1 : intensity}
              stroke={cell.is_zone14 ? '#DFFF00' : 'rgba(255,255,255,0.12)'}
              strokeWidth={cell.is_zone14 ? '0.55' : '0.25'}
              strokeDasharray={cell.is_zone14 ? '1.6,1.1' : undefined}
            />
            {cell.events_count > 0 && (
              <text
                x={x + colW / 2}
                y={y + rowH / 2 + 1}
                textAnchor="middle"
                fill="#FFFFFF"
                fillOpacity={0.9}
                fontSize="2.6"
                fontWeight="800"
              >
                {`${Math.round(homeDom ? cell.home_share : 100 - cell.home_share)}%`}
              </text>
            )}
            {cell.is_zone14 && (
              <text
                x={x + colW / 2}
                y={y + 3.6}
                textAnchor="middle"
                fill="#DFFF00"
                fontSize="1.9"
                fontWeight="800"
              >
                ZONE 14
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}
