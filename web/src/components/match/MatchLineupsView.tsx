'use client';

import React, { useMemo } from 'react';
import { Crown } from 'lucide-react';
import { MatchFormations } from '@/lib/database';
import { PlayerRatingDto } from '@/lib/tactics-client';
import { ensureLegibleHex } from '@/lib/colors';

interface MatchLineupsViewProps {
  formations?: MatchFormations | null;
  playerRatings?: PlayerRatingDto[];
  homeName: string;
  awayName: string;
  homeColor?: string | null;
  awayColor?: string | null;
}

function getRatingPillStyle(rating: number): string {
  if (rating >= 8.0) return 'bg-[#38BDF8] text-[#0A0A0C] shadow-[0_0_8px_rgba(56,189,248,0.4)]';
  if (rating >= 7.0) return 'bg-emerald-500 text-[#0A0A0C]';
  if (rating >= 6.0) return 'bg-amber-400 text-[#0A0A0C]';
  return 'bg-rose-500 text-white';
}

function renderSideColumn(
  title: string,
  formation: string | undefined,
  starters: NonNullable<MatchFormations['home']>['starters'],
  sideColor: string,
  ratingMap: Map<string, PlayerRatingDto>,
  topPlayerId: string | undefined,
) {
  return (
    <div className="bg-[#121316] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-3 shadow-md">
      <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
        <span className="font-tech font-extrabold text-white text-xs sm:text-sm uppercase tracking-wider">{title}</span>
        {formation && (
          <span
            className="px-2.5 py-1 rounded-lg text-xs font-mono font-black border"
            style={{ color: sideColor, borderColor: `${sideColor}40`, backgroundColor: `${sideColor}18` }}
          >
            {formation}
          </span>
        )}
      </div>
      <div className="space-y-1.5">
        {(starters || []).map((p, idx) => {
          const rated = ratingMap.get(p.name.toLowerCase()) ||
            (p.jersey ? ratingMap.get(`#${p.jersey}`) : undefined);
          const isMotm = rated && rated.id === topPlayerId && rated.rating >= 7.2;
          return (
            <div key={`${p.name}-${idx}`} className="flex items-center justify-between text-xs py-1.5 px-2 rounded-xl hover:bg-[#1A1C22] transition-colors">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-6 text-center font-mono font-black text-xs shrink-0" style={{ color: sideColor }}>
                  {p.jersey || '-'}
                </span>
                <span className="font-tech font-bold text-xs sm:text-sm text-white truncate">{p.name}</span>
                {rated && rated.goals > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-[#DFFF00]/20 text-[#DFFF00] font-mono text-xs font-black">{rated.goals}G</span>
                )}
                {rated && rated.assists > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-[#38BDF8]/20 text-[#38BDF8] font-mono text-xs font-black">{rated.assists}A</span>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0 ml-2">
                <span className="text-xs text-white/60 font-bold font-mono">{p.position || ''}</span>
                {rated && rated.rating > 0 && (
                  <span
                    title={rated.is_estimated !== false ? 'Estimated match rating from recorded events' : 'Match rating'}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-mono font-black ${getRatingPillStyle(rated.rating)}`}
                  >
                    {isMotm && <Crown className="w-3 h-3" />}
                    {rated.rating.toFixed(1)}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function MatchLineupsView({
  formations,
  playerRatings = [],
  homeName,
  awayName,
  homeColor,
  awayColor,
}: MatchLineupsViewProps) {
  const { ratingMap, topPlayerId, hasEstimated } = useMemo(() => {
    const map = new Map<string, PlayerRatingDto>();
    const jerseyCounts = new Map<string, number>();
    let best: PlayerRatingDto | undefined;
    let est = false;
    for (const r of playerRatings) {
      map.set(r.name.toLowerCase(), r);
      if (r.jersey) jerseyCounts.set(r.jersey, (jerseyCounts.get(r.jersey) || 0) + 1);
      if (r.is_estimated !== false) est = true;
      if (!best || r.rating > best.rating) best = r;
    }
    for (const r of playerRatings) {
      if (r.jersey && jerseyCounts.get(r.jersey) === 1) map.set(`#${r.jersey}`, r);
    }
    return { ratingMap: map, topPlayerId: best?.id, hasEstimated: est };
  }, [playerRatings]);

  if (!formations) return null;
  const hColor = ensureLegibleHex(formations?.home?.color || homeColor, '#DFFF00');
  const aColor = ensureLegibleHex(formations?.away?.color || awayColor, '#38BDF8');

  return (
    <div className="space-y-3 select-none p-4 sm:p-5">
      {hasEstimated && (
        <p className="text-xs text-white/65 font-tech">
          Player ratings shown here are estimated from recorded match events.
        </p>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {renderSideColumn(homeName, formations?.home?.formation, formations?.home?.starters, hColor, ratingMap, topPlayerId)}
        {renderSideColumn(awayName, formations?.away?.formation, formations?.away?.starters, aColor, ratingMap, topPlayerId)}
      </div>
    </div>
  );
}
