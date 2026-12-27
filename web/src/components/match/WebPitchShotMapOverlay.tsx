'use client';

import React, { useMemo } from 'react';
import { WebPitchPlay } from './WebPitchRadar';
import { calculateShotXg, calculateShotXgot } from './WebPitchXgHelper';

interface WebPitchShotMapOverlayProps {
  plays: WebPitchPlay[];
  selectedPlay: WebPitchPlay | null;
  onSelectPlay: (play: WebPitchPlay | null) => void;
  homeColor: string;
  awayColor: string;
  homeTeam?: string;
  awayTeam?: string;
  isHalfPitch?: boolean;
}

export function resolveShotOutcome(play: WebPitchPlay): {
  label: string;
  color: string;
  priority: number;
} {
  const t = (play.type_text || play.type || '').toLowerCase();
  const text = (play.text || '').toLowerCase();

  if (!t.includes('goal kick') && !t.includes('goalkeeper') && (t.includes('goal') && !t.includes('kick'))) {
    return { label: 'Goal', color: '#DFFF00', priority: 4 };
  }
  if (t.includes('save') || text.includes('saved') || text.includes('parried')) return { label: 'Saved', color: '#38BDF8', priority: 3 };
  if (text.includes('blocked') || text.includes('deflected')) return { label: 'Blocked', color: '#F59E0B', priority: 2 };
  if (text.includes('post') || text.includes('crossbar') || text.includes('woodwork')) return { label: 'Woodwork', color: '#A855F7', priority: 2 };
  return { label: 'Off-Target', color: '#FF2E4D', priority: 1 };
}

export function calculateShotDistanceMeters(xPct: number, yPct: number, isHome: boolean): number {
  const targetX = isHome ? 105 : 0;
  const dist = Math.hypot(targetX - (xPct / 100) * 105, 34 - (yPct / 100) * 68);
  return Number(dist.toFixed(1));
}

export function mapPitchCoordinates(
  xPct: number,
  yPct: number,
  isHalfPitch: boolean,
): { ox: number; oy: number } {
  // SVG parent viewBox handles half-pitch cropping [50..105]; mirror attacking-left coords onto [50..100] cleanly without double-scaling.
  const effectiveX = isHalfPitch && xPct < 50 ? 100 - xPct : xPct;
  const clampedX = Math.max(0, Math.min(100, effectiveX));
  const clampedY = Math.max(4, Math.min(96, yPct));
  return {
    ox: 2 + (clampedX / 100) * 101,
    oy: 2 + (clampedY / 100) * 64,
  };
}

export default function WebPitchShotMapOverlay({
  plays,
  selectedPlay,
  onSelectPlay,
  homeColor,
  awayColor,
  homeTeam = 'Home',
  isHalfPitch = false,
}: WebPitchShotMapOverlayProps) {
  const shotNodes = useMemo(() => {
    const rawShots = plays.filter((p): p is WebPitchPlay & { x_percent: number; y_percent: number } => {
      const t = (p.type_text || p.type || '').toLowerCase();
      if (t.includes('goal kick') || t.includes('goalkeeper')) return false;
      return (t.includes('shot') || t.includes('attempt') || t.includes('save') || (t.includes('goal') && !t.includes('kick'))) && p.x_percent != null && p.y_percent != null;
    });

    const initial = rawShots.map((p) => {
      const isHome = p.side === 'home' ? true : p.side === 'away' ? false : Boolean(p.team_name?.toLowerCase().includes(homeTeam.toLowerCase()));
      const { ox, oy } = mapPitchCoordinates(p.x_percent, p.y_percent, isHalfPitch);
      const targetGoalX = isHalfPitch || isHome ? 102.5 : 2.5;
      const rawTx = p.target_x != null ? 2 + (p.target_x / 100) * 101 : targetGoalX;
      const tx = isHalfPitch ? 102.5 : rawTx;
      const ty = p.target_y != null ? 2 + (p.target_y / 100) * 64 : 34.0;
      const outcome = resolveShotOutcome(p);
      const xg = p.xg ?? calculateShotXg(p, isHome);
      const xgot = calculateShotXgot(xg, p.goal_position_y);
      const distM = calculateShotDistanceMeters(p.x_percent, p.y_percent, isHome);
      const radius = Math.max(1.5, Math.min(3.4, 1.35 + xg * 2.4));
      return { p, isHome, ox, oy, tx, ty, outcome, xg, xgot, distM, radius, dx: ox, dy: oy, isClustered: false };
    });

    for (let i = 0; i < initial.length; i++) {
      const cluster = [initial[i]];
      for (let j = i + 1; j < initial.length; j++) {
        if (Math.hypot(initial[i].ox - initial[j].ox, initial[i].oy - initial[j].oy) < 2.4) cluster.push(initial[j]);
      }
      if (cluster.length > 1) {
        cluster.forEach((item, cIdx) => {
          const angle = (2 * Math.PI * cIdx) / cluster.length - Math.PI / 2;
          item.dx = Math.max(3, Math.min(102, item.ox + 2.0 * Math.cos(angle)));
          item.dy = Math.max(4, Math.min(64, item.oy + 2.0 * Math.sin(angle)));
          item.isClustered = true;
        });
      }
    }

    return initial.sort((a, b) => {
      if (selectedPlay?.id === a.p.id) return 1;
      if (selectedPlay?.id === b.p.id) return -1;
      return a.outcome.priority - b.outcome.priority;
    });
  }, [plays, selectedPlay, homeTeam, isHalfPitch]);

  return (
    <g className="shot-map-overlay select-none">
      <defs>
        <marker id="shotArrow" viewBox="0 0 6 6" refX="4" refY="3" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
          <path d="M 0 0 L 6 3 L 0 6 z" fill="rgba(255,255,255,0.7)" />
        </marker>
      </defs>

      {shotNodes.map((n) => {
        const isSelected = selectedPlay?.id === n.p.id;
        const teamColor = n.isHome ? homeColor : awayColor;
        const isGoal = n.outcome.label === 'Goal';
        const isBlocked = n.outcome.label === 'Blocked';
        const isOffTarget = n.outcome.label === 'Off-Target';
        const r = n.radius;

        return (
          <g key={n.p.id} onClick={(e) => { e.stopPropagation(); onSelectPlay(isSelected ? null : n.p); }} className="cursor-pointer group">
            <line
              x1={n.dx} y1={n.dy} x2={n.tx} y2={n.ty}
              stroke={n.outcome.color} strokeWidth={isSelected ? '0.9' : '0.4'}
              strokeDasharray={isGoal ? 'none' : '1.5,1'} opacity={isSelected ? 1 : 0.55} markerEnd="url(#shotArrow)"
            />
            {n.isClustered && (
              <line x1={n.ox} y1={n.oy} x2={n.dx} y2={n.dy} stroke={teamColor} strokeWidth="0.25" opacity="0.45" strokeDasharray="0.8,0.8" />
            )}
            {(isGoal || isSelected) && <circle cx={n.dx} cy={n.dy} r={r + 1.5} fill={n.outcome.color} opacity={isSelected ? 0.42 : 0.24} />}

            {isBlocked ? (
              <polygon
                points={`${n.dx},${n.dy - r} ${n.dx + r},${n.dy} ${n.dx},${n.dy + r} ${n.dx - r},${n.dy}`}
                fill={n.outcome.color} stroke={isSelected ? '#FFFFFF' : teamColor} strokeWidth={isSelected ? '0.8' : '0.45'}
              />
            ) : (
              <circle
                cx={n.dx} cy={n.dy} r={r}
                fill={isOffTarget ? 'rgba(10,12,16,0.85)' : n.outcome.color}
                stroke={isSelected ? '#FFFFFF' : isOffTarget ? n.outcome.color : teamColor}
                strokeWidth={isSelected ? '0.85' : isOffTarget ? '0.6' : '0.45'}
              />
            )}

            {isGoal && <circle cx={n.dx} cy={n.dy} r={r * 0.4} fill="#0A0A0C" />}

            {isSelected && (
              <g transform={`translate(${Math.min(84, Math.max(20, n.dx))}, ${Math.max(8, n.dy - 6)})`}>
                <rect x="-20" y="-4.2" width="40" height="8.4" rx="1.8" fill="#0A0A0C" fillOpacity="0.96" stroke={teamColor} strokeWidth="0.5" />
                <text x="0" y="-1.2" fontSize="2.2" textAnchor="middle" fill="#FFFFFF" fontWeight="900" fontFamily="sans-serif">
                  {n.p.player || 'Shot'} • {n.p.clock}
                </text>
                <text x="0" y="2.0" fontSize="1.8" textAnchor="middle" fill="#DFFF00" fontWeight="bold" fontFamily="monospace">
                  xG {n.xg.toFixed(2)} • {n.distM}m • {n.outcome.label}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
}
