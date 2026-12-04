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
          ? 'bg-[#DFFF00]/10 border-[#DFFF00]/50 shadow-[0_0_16px_rgba(223,255,0,0.12)]'
          : 'bg-[#1A1C22] border-white/10 hover:border-[#DFFF00]/40'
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
          <span className="text-xs text-white/70 font-tech uppercase tracking-wider font-semibold">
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
            className="p-2 rounded-xl border border-white/10 bg-[#121316] hover:bg-white/10 text-[#DFFF00] hover:text-white transition-all cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
          </a>
        )}

        <button
          type="button"
          aria-label={`Toggle ${club.name}`}
          className={`p-2 rounded-xl border transition-all cursor-pointer ${
            isFav
              ? 'bg-[#DFFF00] text-[#0A0A0C] border-[#DFFF00] shadow-[0_0_10px_rgba(223,255,0,0.3)]'
              : 'bg-[#121316] text-white/60 border-white/10 hover:text-white hover:border-white/25'
          }`}
        >
          <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
        </button>
      </div>
    </div>
  );
}
