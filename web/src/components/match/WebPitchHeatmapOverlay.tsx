'use client';

import React, { useMemo } from 'react';
import { WebPitchPlay } from './WebPitchRadar';
import { HeatmapPointDto } from '@/lib/tactics-client';
import {
  buildDensityDots,
  buildThermalCells,
  countZone14,
  summarizeThirds,
  type HeatmapTeamFilter,
  type ThermalCell,
} from './WebPitchHeatmapMath';

interface WebPitchHeatmapOverlayProps {
  plays: WebPitchPlay[];
  heatmapPoints?: HeatmapPointDto[];
  timelineMinute?: number;
  selectedPlayerName?: string | null;
  heatmapTeam: HeatmapTeamFilter;
  homeTeam: string;
  awayTeam: string;
  homeColor: string;
  awayColor: string;
}

export default function WebPitchHeatmapOverlay({
  plays,
  heatmapPoints = [],
  timelineMinute = 120,
  heatmapTeam,
  homeTeam,
  awayTeam,
  homeColor,
  awayColor,
}: WebPitchHeatmapOverlayProps) {
  const densityDots = useMemo(
    () => buildDensityDots(plays, heatmapPoints, timelineMinute, heatmapTeam, { home: homeTeam, away: awayTeam }),
    [heatmapPoints, plays, timelineMinute, heatmapTeam, homeTeam, awayTeam],
  );
  const zone14 = useMemo(() => countZone14(plays, homeTeam), [plays, homeTeam]);
  const thermalCells = useMemo(() => buildThermalCells(densityDots), [densityDots]);
  const thirds = useMemo(() => summarizeThirds(densityDots), [densityDots]);
  const showHome = heatmapTeam === 'ALL' || heatmapTeam === 'HOME';
  const showAway = heatmapTeam === 'ALL' || heatmapTeam === 'AWAY';

  return (
    <g className="tactical-zones-overlay select-none">
      <ThermalCells cells={thermalCells} />
      <ThirdsLabels homeThird={thirds.homeThird} middleThird={thirds.middleThird} awayThird={thirds.awayThird} />
      {showHome && <Zone14Box x={70.0} color="#DFFF00" entries={zone14.homeEntries} shots={zone14.homeShots} />}
      {showAway && <Zone14Box x={18.5} color={awayColor} entries={zone14.awayEntries} shots={zone14.awayShots} />}
      <TiltBadge homeTilt={thirds.homeTilt} awayTilt={thirds.awayTilt} homeColor={homeColor} awayColor={awayColor} />
    </g>
  );
}

function ThermalCells({ cells }: { cells: ThermalCell[] }) {
  return (
    <>
      {cells.map((cell) => (
        <rect
          key={cell.key}
          x={cell.x}
          y={cell.y}
          width={cell.w}
          height={cell.h}
          fill={cell.fill}
          fillOpacity={cell.opacity}
          pointerEvents="none"
        />
      ))}
    </>
  );
}

function ThirdsLabels({ homeThird, middleThird, awayThird }: { homeThird: number; middleThird: number; awayThird: number }) {
  const bands = [
    { x: 18.8, label: `DEF 1/3 (${homeThird}%)` },
    { x: 52.5, label: `MID 1/3 (${middleThird}%)` },
    { x: 86.1, label: `ATT 1/3 (${awayThird}%)` },
  ];
  return (
    <>
      <line x1="35.6" y1="2" x2="35.6" y2="66" stroke="rgba(255,255,255,0.22)" strokeWidth="0.5" strokeDasharray="2.5,2" />
      <line x1="69.3" y1="2" x2="69.3" y2="66" stroke="rgba(255,255,255,0.22)" strokeWidth="0.5" strokeDasharray="2.5,2" />
      {bands.map((b) => (
        <g key={b.label} transform={`translate(${b.x}, 6)`}>
          <rect x="-14" y="-2.5" width="28" height="5.0" rx="1.4" fill="#0A0A0C" fillOpacity="0.9" stroke="rgba(255,255,255,0.18)" strokeWidth="0.3" />
          <text x="0" y="0.8" fontSize="2.2" textAnchor="middle" fill="#FFFFFF" fontWeight="800" fontFamily="sans-serif">{b.label}</text>
        </g>
      ))}
    </>
  );
}

/** Dashed Zone 14 corridor for one side; the box spans 16.5 x 25 pitch units starting at x. */
function Zone14Box({ x, color, entries, shots }: { x: number; color: string; entries: number; shots: number }) {
  const cx = x + 8.2;
  return (
    <g>
      <rect x={x} y="21.5" width="16.5" height="25.0" fill={color} fillOpacity="0.06" stroke={color} strokeOpacity="0.45" strokeWidth="0.5" strokeDasharray="2,1.5" rx="1.4" />
      <text x={cx} y="32.0" fontSize="2.2" textAnchor="middle" fill={color} fontWeight="900">ZONE 14</text>
      <text x={cx} y="35.5" fontSize="1.6" textAnchor="middle" fill="#FFFFFF" fontWeight="bold">{entries} Entries | {shots} Shots</text>
    </g>
  );
}

interface TiltBadgeProps {
  homeTilt: number;
  awayTilt: number;
  homeColor: string;
  awayColor: string;
}

function TiltBadge({ homeTilt, awayTilt, homeColor, awayColor }: TiltBadgeProps) {
  return (
    <g transform="translate(3, 59.5)">
      <rect x="0" y="0" width="64" height="6.5" rx="1.4" fill="#0A0A0C" fillOpacity="0.95" stroke="rgba(255,255,255,0.22)" strokeWidth="0.35" />
      <text x="3.0" y="4.2" fontSize="2.0" fill="#A1A1AA" fontWeight="bold">TERRITORIAL TILT:</text>
      <circle cx="31" cy="3.3" r="1.2" fill={homeColor} />
      <text x="33.5" y="4.2" fontSize="2.0" fill="#FFFFFF" fontWeight="900" fontFamily="monospace">{homeTilt}%</text>
      <line x1="43.5" y1="1.2" x2="43.5" y2="5.3" stroke="rgba(255,255,255,0.2)" strokeWidth="0.35" />
      <circle cx="48" cy="3.3" r="1.2" fill={awayColor} />
      <text x="50.5" y="4.2" fontSize="2.0" fill="#FFFFFF" fontWeight="900" fontFamily="monospace">{awayTilt}%</text>
    </g>
  );
}
