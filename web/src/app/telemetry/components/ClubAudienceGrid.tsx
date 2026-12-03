'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { Users, Smartphone, Globe, ChevronRight } from 'lucide-react';
import { formatWibDateTime } from './analytics/analyticsHelper';
import type { ClubPopularity } from './clubAudienceHelper';

const INITIAL_VISIBLE = 12;

interface ClubCardProps {
  club: ClubPopularity;
  rank: number;
  max: number;
  onSelect: (club: ClubPopularity) => void;
}

function ClubCard({ club, rank, max, onSelect }: ClubCardProps) {
  const pct = max > 0 ? Math.max(4, Math.round((club.count / max) * 100)) : 0;
  return (
    <button
      type="button"
      onClick={() => onSelect(club)}
      className="w-full text-left bg-slate-950/70 border border-slate-800 rounded-2xl p-4 space-y-3 hover:border-indigo-500/60 hover:bg-slate-950 transition cursor-pointer group"
    >
      <div className="flex items-center gap-3">
        <div className="relative w-12 h-12 shrink-0 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center">
          {club.crestUrl ? (
            <Image src={club.crestUrl} alt={club.name} width={36} height={36} className="w-9 h-9 object-contain" unoptimized />
          ) : (
            <Users className="w-5 h-5 text-slate-500" />
          )}
          <span className="absolute -top-2 -left-2 min-w-6 h-6 px-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold font-mono flex items-center justify-center">
            #{rank}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-white truncate group-hover:text-indigo-200 transition">{club.name}</p>
          <p className="text-[10px] font-mono text-slate-500 inline-flex items-center gap-1">
            {club.clubId ? `Club ID ${club.clubId} · ` : ''}
            <span className="text-indigo-400/90 group-hover:text-indigo-300 inline-flex items-center">
              View devices <ChevronRight className="w-3 h-3" />
            </span>
          </p>
        </div>
        <div className="text-right shrink-0">
          <p className="text-xl font-bold font-mono text-cyan-400 leading-none">{club.count}</p>
          <p className="text-[10px] font-mono text-slate-500">device{club.count === 1 ? '' : 's'}</p>
        </div>
      </div>
      <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
        <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400" style={{ width: `${pct}%` }} />
      </div>
      <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
        <span className="inline-flex items-center gap-3">
          <span className="inline-flex items-center gap-1"><Smartphone className="w-3 h-3 text-emerald-400" />{club.android}</span>
          <span className="inline-flex items-center gap-1"><Globe className="w-3 h-3 text-sky-400" />{club.web}</span>
        </span>
        {club.lastFollowed ? <span className="text-slate-500">{formatWibDateTime(club.lastFollowed)}</span> : null}
      </div>
    </button>
  );
}

interface ClubAudienceGridProps {
  clubs: ClubPopularity[];
  onSelectClub: (club: ClubPopularity) => void;
}

export function ClubAudienceGrid({ clubs, onSelectClub }: ClubAudienceGridProps) {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? clubs : clubs.slice(0, INITIAL_VISIBLE);
  const max = clubs[0]?.count || 0;
  return (
    <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">
          Top Subscribed Clubs ({clubs.length}) · Click a club to inspect devices
        </p>
        {clubs.length > INITIAL_VISIBLE && (
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="text-[11px] font-mono text-indigo-300 hover:text-indigo-200"
          >
            {showAll ? 'Show top 12' : `Show all ${clubs.length}`}
          </button>
        )}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {visible.map((club, i) => (
          <ClubCard key={club.key} club={club} rank={i + 1} max={max} onSelect={onSelectClub} />
        ))}
      </div>
    </div>
  );
}
