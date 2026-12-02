'use client';

import React from 'react';
import { Tv, ExternalLink, Info } from 'lucide-react';
import { useUserRegion } from '@/hooks/useUserRegion';
import { useMerchandisePreference } from '@/hooks/useMerchandisePreference';
import { resolveMatchBroadcasters } from '@/lib/affiliate/broadcasters';

interface MatchBroadcasterAffiliateCardProps {
  competitionId: string;
  competitionName: string;
}

export default function MatchBroadcasterAffiliateCard({
  competitionId,
  competitionName,
}: MatchBroadcasterAffiliateCardProps) {
  const { isMerchandiseEnabled } = useMerchandisePreference();
  const { country } = useUserRegion();
  const broadcasters = resolveMatchBroadcasters(competitionId, country);

  if (!isMerchandiseEnabled || broadcasters.length === 0) {
    return null;
  }

  return (
    <section className="rounded-2xl bg-[#121316] border border-white/10 p-4 sm:p-5 space-y-3 font-tech shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
        <div className="flex items-center gap-2">
          <Tv className="w-4 h-4 text-[#DFFF00]" />
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
            Official Broadcasters ({competitionName})
          </h3>
        </div>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[10px] font-bold text-white/70">
          <Info className="w-3 h-3 text-[#38BDF8]" /> Affiliate Disclosure
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {broadcasters.map((b) => (
          <a
            key={`${b.countryCode}_${b.broadcasterName}`}
            href={b.officialWebsite}
            target="_blank"
            rel="sponsored noopener noreferrer"
            className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#0A0A0C] border border-white/10 hover:border-[#DFFF00]/45 transition"
          >
            <div className="min-w-0">
              <span className="text-xs font-bold text-white block truncate">{b.broadcasterName}</span>
              <span className="text-[10px] text-white/50 block">
                {b.countryName} | {b.platformType}
              </span>
            </div>
            <ExternalLink className="w-3.5 h-3.5 text-[#DFFF00] shrink-0" />
          </a>
        ))}
      </div>

      <p className="text-[10px] text-white/40 leading-relaxed">
        Official rights-holder directory. Outbound links may carry partner referral attribution at zero extra cost; disable recommendations anytime in Settings.
      </p>
    </section>
  );
}
