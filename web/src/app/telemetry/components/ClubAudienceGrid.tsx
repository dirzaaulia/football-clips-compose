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
      className="w-full text-left bg-[#0A0A0C]/70 border border-white/10 rounded-2xl p-4 space-y-3 hover:border-[#DFFF00]/35 hover:bg-[#0A0A0C] transition cursor-pointer group"
    >
      <div className="flex items-center gap-3">
        <div className="relative w-12 h-12 shrink-0 rounded-xl bg-[#121316] border border-white/10 flex items-center justify-center">
          {club.crestUrl ? (
            <Image src={club.crestUrl} alt={club.name} width={36} height={36} className="w-9 h-9 object-contain" unoptimized />
          ) : (
            <Users className="w-5 h-5 text-white/45" />
          )}
          <span className="absolute -top-2 -left-2 min-w-6 h-6 px-1 rounded-full bg-[#DFFF00] text-[#0A0A0C] text-xs font-bold font-mono flex items-center justify-center">
            #{rank}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-white truncate group-hover:text-[#DFFF00] transition">{club.name}</p>
          <p className="text-xs font-mono text-white/45 inline-flex items-center gap-1">
            {club.clubId ? `Club ID ${club.clubId} · ` : ''}
            <span className="text-[#DFFF00] group-hover:text-[#DFFF00] inline-flex items-center">
              View devices <ChevronRight className="w-3 h-3" />
            </span>
          </p>
        </div>
        <div className="text-right shrink-0">
          <p className="text-xl font-bold font-mono text-[#38BDF8] leading-none">{club.count}</p>
          <p className="text-xs font-mono text-white/45">device{club.count === 1 ? '' : 's'}</p>
        </div>
      </div>
      <div className="h-1.5 rounded-full bg-[#1A1C22] overflow-hidden">
        <div className="h-full rounded-full bg-gradient-to-r from-[#DFFF00] to-[#38BDF8]" style={{ width: `${pct}%` }} />
      </div>
      <div className="flex items-center justify-between text-xs font-mono text-white/60">
        <span className="inline-flex items-center gap-3">
          <span className="inline-flex items-center gap-1"><Smartphone className="w-3 h-3 text-[#DFFF00]" />{club.android}</span>
          <span className="inline-flex items-center gap-1"><Globe className="w-3 h-3 text-[#38BDF8]" />{club.web}</span>
        </span>
        {club.lastFollowed ? <span className="text-white/45">{formatWibDateTime(club.lastFollowed)}</span> : null}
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
    <div className="bg-[#121316]/60 border border-white/10 rounded-2xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-mono text-white/60 uppercase tracking-wider">
          Top Subscribed Clubs ({clubs.length}) · Click a club to inspect devices
        </p>
        {clubs.length > INITIAL_VISIBLE && (
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="text-xs font-mono text-[#DFFF00] hover:text-[#DFFF00]"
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
