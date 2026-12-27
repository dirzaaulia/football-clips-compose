'use client';

import React, { useMemo } from 'react';
import { WebPitchPlay } from './WebPitchRadar';
import { HeatmapPointDto } from '@/lib/tactics-client';
import {
  buildDensityDots,
  countZone14,
  summarizeThirds,
  type DensityDot,
  type HeatmapTeamFilter,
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
  const thirds = useMemo(() => summarizeThirds(densityDots, heatmapTeam), [densityDots, heatmapTeam]);
  const showHome = heatmapTeam === 'ALL' || heatmapTeam === 'HOME';
  const showAway = heatmapTeam === 'ALL' || heatmapTeam === 'AWAY';

  return (
    <g className="tactical-zones-overlay select-none">
      <defs>
        <radialGradient id="fcHeatGaussian">
          <stop offset="0%" stopColor="#EF4444" stopOpacity="0.28" />
          <stop offset="38%" stopColor="#F59E0B" stopOpacity="0.18" />
          <stop offset="72%" stopColor="#10B981" stopOpacity="0.09" />
          <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
        </radialGradient>
        <clipPath id="fcPitchBoundsClip">
          <rect x="2" y="2" width="101" height="64" rx="2" />
        </clipPath>
      </defs>
      <SmoothGaussianSplats dots={densityDots} />
      {!thirds.empty && (
        <ThirdsLabels
          homeThird={thirds.homeThird}
          middleThird={thirds.middleThird}
          awayThird={thirds.awayThird}
          isAway={heatmapTeam === 'AWAY'}
        />
      )}
      {showHome && <Zone14Box x={70.0} color="#DFFF00" entries={zone14.homeEntries} shots={zone14.homeShots} />}
      {showAway && <Zone14Box x={18.5} color={awayColor} entries={zone14.awayEntries} shots={zone14.awayShots} />}
      {!thirds.empty && (
        <TiltBadge homeTilt={thirds.homeTilt} awayTilt={thirds.awayTilt} homeColor={homeColor} awayColor={awayColor} />
      )}
    </g>
  );
}

function SmoothGaussianSplats({ dots }: { dots: DensityDot[] }) {
  return (
    <g clipPath="url(#fcPitchBoundsClip)" pointerEvents="none">
      {dots.map((d) => (
        <circle
          key={d.key}
          cx={2 + (Math.max(2, Math.min(98, d.x)) / 100) * 101}
          cy={2 + (Math.max(3, Math.min(97, d.y)) / 100) * 64}
          r={Math.max(10, Math.min(18, d.radius * 1.45))}
          fill="url(#fcHeatGaussian)"
        />
      ))}
    </g>
  );
}

function ThirdsLabels({
  homeThird,
  middleThird,
  awayThird,
  isAway,
}: {
  homeThird: number;
  middleThird: number;
  awayThird: number;
  isAway: boolean;
}) {
  const bands = isAway
    ? [
        { x: 18.8, label: `ATT 1/3 (${awayThird}%)` },
        { x: 52.5, label: `MID 1/3 (${middleThird}%)` },
        { x: 86.1, label: `DEF 1/3 (${homeThird}%)` },
      ]
    : [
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
      <text x="3.0" y="4.2" fontSize="2.0" fill="#A1A1AA" fontWeight="bold">FINAL 3RD SHARE:</text>
      <circle cx="32" cy="3.3" r="1.2" fill={homeColor} />
      <text x="34.5" y="4.2" fontSize="2.0" fill="#FFFFFF" fontWeight="900" fontFamily="monospace">{homeTilt}%</text>
      <line x1="44.5" y1="1.2" x2="44.5" y2="5.3" stroke="rgba(255,255,255,0.2)" strokeWidth="0.35" />
      <circle cx="48.5" cy="3.3" r="1.2" fill={awayColor} />
      <text x="51" y="4.2" fontSize="2.0" fill="#FFFFFF" fontWeight="900" fontFamily="monospace">{awayTilt}%</text>
    </g>
  );
}

