'use client';

import React, { useMemo } from 'react';
import { WebPitchPlay } from './WebPitchRadar';
import { HeatmapPointDto } from '@/lib/tactics-client';

interface WebPitchHeatmapOverlayProps {
  plays: WebPitchPlay[];
  heatmapPoints?: HeatmapPointDto[];
  timelineMinute?: number;
  selectedPlayerName?: string | null;
  heatmapTeam: 'ALL' | 'HOME' | 'AWAY';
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
  const densityDots = useMemo(() => {
    if (heatmapPoints.length > 0) {
      return heatmapPoints
        .filter((pt) => pt.minute <= timelineMinute)
        .filter((pt) => heatmapTeam === 'ALL' || (heatmapTeam === 'HOME' ? pt.side === 'home' : pt.side === 'away'))
        .slice(0, 80)
        .map((pt, idx) => ({
          key: `hp-${idx}-${pt.minute}`,
          x: pt.x,
          y: pt.y,
          isHome: pt.side === 'home',
          radius: Math.max(6.5, Math.min(12.5, 7 + pt.weight * 3.5)),
        }));
    }
    return plays
      .filter((p): p is WebPitchPlay & { x_percent: number; y_percent: number } => p.x_percent != null && p.y_percent != null)
      .filter((p) => {
        const tName = (p.team_name || '').toLowerCase();
        if (heatmapTeam === 'HOME') return p.side === 'home' || tName.includes(homeTeam.toLowerCase());
        if (heatmapTeam === 'AWAY') return p.side === 'away' || tName.includes(awayTeam.toLowerCase());
        return true;
      })
      .slice(0, 60)
      .map((p) => ({
        key: p.id,
        x: p.x_percent,
        y: p.y_percent,
        isHome: p.side === 'home' || Boolean(p.team_name?.toLowerCase().includes(homeTeam.toLowerCase())),
        radius: 9.0,
      }));
  }, [heatmapPoints, plays, timelineMinute, heatmapTeam, homeTeam, awayTeam]);

  const { homeZ14Count, awayZ14Count, homeZ14Shots, awayZ14Shots, homeThird, middleThird, awayThird, homeTilt, awayTilt } = useMemo(() => {
    let hCount = 0; let aCount = 0; let hShots = 0; let aShots = 0;
    const valid = plays.filter((p): p is WebPitchPlay & { x_percent: number; y_percent: number } => p.x_percent != null && p.y_percent != null);
    for (const p of valid) {
      const isShot = (p.type_text || p.type || '').toLowerCase().includes('shot');
      const isHome = p.side === 'home' || Boolean(p.team_name?.toLowerCase().includes(homeTeam.toLowerCase()));
      if (isHome && p.x_percent >= 66 && p.x_percent <= 84 && p.y_percent >= 30 && p.y_percent <= 70) {
        hCount++; if (isShot) hShots++;
      } else if (!isHome && p.x_percent >= 16 && p.x_percent <= 34 && p.y_percent >= 30 && p.y_percent <= 70) {
        aCount++; if (isShot) aShots++;
      }
    }
    if (valid.length === 0) return { homeZ14Count: hCount, awayZ14Count: aCount, homeZ14Shots: hShots, awayZ14Shots: aShots, homeThird: 33, middleThird: 34, awayThird: 33, homeTilt: 50, awayTilt: 50 };
    const total = valid.length;
    const dCount = valid.filter((p) => p.x_percent < 33).length;
    const mCount = valid.filter((p) => p.x_percent >= 33 && p.x_percent <= 66).length;
    const aCountT = valid.filter((p) => p.x_percent > 66).length;
    const homeFin = valid.filter((p) => (p.side === 'home' || p.team_name?.toLowerCase().includes(homeTeam.toLowerCase())) && p.x_percent > 66).length;
    const awayFin = valid.filter((p) => (p.side === 'away' || p.team_name?.toLowerCase().includes(awayTeam.toLowerCase())) && p.x_percent < 33).length;
    const hTilt = Math.min(85, Math.max(15, Math.round((homeFin / Math.max(1, homeFin + awayFin)) * 100)));
    return {
      homeZ14Count: hCount, awayZ14Count: aCount, homeZ14Shots: hShots, awayZ14Shots: aShots,
      homeThird: Math.round((dCount / total) * 100), middleThird: Math.round((mCount / total) * 100), awayThird: Math.round((aCountT / total) * 100),
      homeTilt: hTilt, awayTilt: 100 - hTilt,
    };
  }, [plays, homeTeam, awayTeam]);

  return (
    <g className="tactical-zones-overlay select-none">
      <defs>
        <radialGradient id="gaussianHomeHeat" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#DFFF00" stopOpacity="0.62" />
          <stop offset="30%" stopColor="#F59E0B" stopOpacity="0.38" />
          <stop offset="65%" stopColor={homeColor} stopOpacity="0.18" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="gaussianAwayHeat" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#DFFF00" stopOpacity="0.56" />
          <stop offset="35%" stopColor="#F59E0B" stopOpacity="0.34" />
          <stop offset="70%" stopColor={awayColor} stopOpacity="0.2" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
        </radialGradient>
      </defs>

      {densityDots.map((d) => (
        <circle
          key={d.key}
          cx={2 + (d.x / 100) * 101}
          cy={2 + (d.y / 100) * 64}
          r={d.radius}
          fill={d.isHome ? 'url(#gaussianHomeHeat)' : 'url(#gaussianAwayHeat)'}
          pointerEvents="none"
        />
      ))}

      <line x1="35.6" y1="2" x2="35.6" y2="66" stroke="rgba(255,255,255,0.22)" strokeWidth="0.5" strokeDasharray="2.5,2" />
      <line x1="69.3" y1="2" x2="69.3" y2="66" stroke="rgba(255,255,255,0.22)" strokeWidth="0.5" strokeDasharray="2.5,2" />

      {[{ x: 18.8, label: `DEF 1/3 (${homeThird}%)` }, { x: 52.5, label: `MID 1/3 (${middleThird}%)` }, { x: 86.1, label: `ATT 1/3 (${awayThird}%)` }].map((b) => (
        <g key={b.label} transform={`translate(${b.x}, 6)`}>
          <rect x="-14" y="-2.5" width="28" height="5.0" rx="1.4" fill="#0A0A0C" fillOpacity="0.9" stroke="rgba(255,255,255,0.18)" strokeWidth="0.3" />
          <text x="0" y="0.8" fontSize="2.2" textAnchor="middle" fill="#FFFFFF" fontWeight="800" fontFamily="sans-serif">{b.label}</text>
        </g>
      ))}

      {(heatmapTeam === 'ALL' || heatmapTeam === 'HOME') && (
        <g>
          <rect x="70.0" y="21.5" width="16.5" height="25.0" fill="rgba(223,255,0,0.06)" stroke="#DFFF00" strokeOpacity="0.45" strokeWidth="0.5" strokeDasharray="2,1.5" rx="1.4" />
          <text x="78.2" y="32.0" fontSize="2.2" textAnchor="middle" fill="#DFFF00" fontWeight="900">ZONE 14</text>
          <text x="78.2" y="35.5" fontSize="1.6" textAnchor="middle" fill="#FFFFFF" fontWeight="bold">{homeZ14Count} Entries | {homeZ14Shots} Shots</text>
        </g>
      )}
      {(heatmapTeam === 'ALL' || heatmapTeam === 'AWAY') && (
        <g>
          <rect x="18.5" y="21.5" width="16.5" height="25.0" fill={awayColor} fillOpacity="0.06" stroke={awayColor} strokeOpacity="0.5" strokeWidth="0.5" strokeDasharray="2,1.5" rx="1.4" />
          <text x="26.7" y="32.0" fontSize="2.2" textAnchor="middle" fill={awayColor} fontWeight="900">ZONE 14</text>
          <text x="26.7" y="35.5" fontSize="1.6" textAnchor="middle" fill="#FFFFFF" fontWeight="bold">{awayZ14Count} Entries | {awayZ14Shots} Shots</text>
        </g>
      )}

      <g transform="translate(3, 59.5)">
        <rect x="0" y="0" width="64" height="6.5" rx="1.4" fill="#0A0A0C" fillOpacity="0.95" stroke="rgba(255,255,255,0.22)" strokeWidth="0.35" />
        <text x="3.0" y="4.2" fontSize="2.0" fill="#A1A1AA" fontWeight="bold">TERRITORIAL TILT:</text>
        <circle cx="31" cy="3.3" r="1.2" fill={homeColor} />
        <text x="33.5" y="4.2" fontSize="2.0" fill="#FFFFFF" fontWeight="900" fontFamily="monospace">{homeTilt}%</text>
        <line x1="43.5" y1="1.2" x2="43.5" y2="5.3" stroke="rgba(255,255,255,0.2)" strokeWidth="0.35" />
        <circle cx="48" cy="3.3" r="1.2" fill={awayColor} />
        <text x="50.5" y="4.2" fontSize="2.0" fill="#FFFFFF" fontWeight="900" fontFamily="monospace">{awayTilt}%</text>
      </g>
    </g>
  );
}
