'use client';

import React from 'react';
import { Star, ShoppingBag } from 'lucide-react';
import GlassLogoBadge from '@/components/common/GlassLogoBadge';
import { buildClubGearUrl } from '@/lib/affiliate/amazon';
import type { SupportedClub } from '@/hooks/useSupportedClubs';

interface ClubFollowListItemProps {
  club: SupportedClub;
  isFav: boolean;
  isMerchandiseEnabled: boolean;
  country?: string | null;
  onToggle: (id: string) => void;
}

export function ClubFollowListItem({
  club,
  isFav,
  isMerchandiseEnabled,
  country,
  onToggle,
}: ClubFollowListItemProps) {
  return (
    <div
      onClick={() => onToggle(club.id)}
      className={`flex items-center justify-between p-3 rounded-2xl border transition-all cursor-pointer select-none ${
        isFav
          ? 'bg-[#1E3A8A]/30 border-[#7098F8]/60 shadow-[0_0_12px_rgba(112,152,248,0.15)]'
          : 'bg-[#1E2227] border-[#334155]/60 hover:border-[#7098F8]/40'
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <GlassLogoBadge
          src={club.crest_url || club.crestUrl}
          alt={club.name}
          size={32}
          imageClassName="object-contain p-0.5"
        />
        <div className="min-w-0 flex-1">
          <h4 className="text-xs sm:text-sm font-bold text-white line-clamp-2 leading-tight">
            {club.name}
          </h4>
          <span className="text-[10px] text-[#94A3B8] uppercase tracking-wider font-semibold">
            {club.competition_name || club.leagueName || 'Club'}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {isMerchandiseEnabled && (
          <a
            href={buildClubGearUrl(club.name, 'jersey', country)}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={(e) => e.stopPropagation()}
            title={`Shop ${club.name} gear on Amazon`}
            className="p-1.5 rounded-xl border border-[#334155] bg-[#181C20] hover:bg-[#1E2227] text-[#7098F8] hover:text-white transition-all cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
          </a>
        )}

        <button
          type="button"
          aria-label={`Toggle ${club.name}`}
          className={`p-1.5 rounded-xl border transition-all ${
            isFav
              ? 'bg-[#7098F8] text-[#101418] border-[#7098F8]'
              : 'bg-[#181C20] text-[#94A3B8] border-[#334155] hover:text-white'
          }`}
        >
          <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
        </button>
      </div>
    </div>
  );
}
