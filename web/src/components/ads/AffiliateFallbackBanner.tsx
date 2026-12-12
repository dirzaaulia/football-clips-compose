'use client';

import React, { useEffect, useId, useState } from 'react';
import { ExternalLink, ShoppingBag } from 'lucide-react';
import {
  buildRegionalFallbackOffer,
  fetchGatewayAffiliateOffer,
  GatewayAffiliateOffer,
  inferBrowserCountry,
  resolveClubKitPhoto,
} from '@/lib/affiliate/amazon';
import {
  nextAffiliateSlotSeed,
  resolvePriorityAffiliateClub,
} from '@/lib/affiliate/clubSelector';

function hashStableSlotId(rawId: string): number {
  let hash = 0;
  for (let i = 0; i < rawId.length; i += 1) {
    hash = (hash * 31 + rawId.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}
import { API_GATEWAY_URL, SITE_PRO_NAME } from '@/lib/site-config';
import { useMerchandisePreference } from '@/hooks/useMerchandisePreference';
import { useMyClubs } from '@/hooks/useMyClubs';
import { useSupportedClubs } from '@/hooks/useSupportedClubs';

interface AffiliateFallbackBannerProps {
  club?: string;
  slotSeed?: number;
  compact?: boolean;
  className?: string;
}

export default function AffiliateFallbackBanner({
  club,
  slotSeed,
  compact = false,
  className = '',
}: AffiliateFallbackBannerProps) {
  const { isMerchandiseEnabled: merchandiseEnabled } = useMerchandisePreference();
  const { favoriteClubs } = useMyClubs();
  const supportedClubs = useSupportedClubs();
  const optOut = !merchandiseEnabled;

  const reactId = useId();
  const [rotatedSeed, setRotatedSeed] = useState<number | null>(null);
  const effectiveSeed = slotSeed ?? rotatedSeed ?? hashStableSlotId(reactId);

  const priorityClub = resolvePriorityAffiliateClub(club, favoriteClubs, supportedClubs, effectiveSeed);
  const [offer, setOffer] = useState<GatewayAffiliateOffer>(() =>
    buildRegionalFallbackOffer(priorityClub.name, inferBrowserCountry()),
  );

  useEffect(() => {
    let active = true;
    async function load() {
      let cc = inferBrowserCountry();
      try {
        const geoRes = await fetch(`${API_GATEWAY_URL}/v1/geo`, { signal: AbortSignal.timeout(2_000) });
        if (geoRes.ok) {
          const geo = (await geoRes.json()) as { country?: string; country_code?: string };
          const rawCc = geo.country || geo.country_code;
          if (rawCc && rawCc.length === 2) cc = rawCc.toUpperCase();
        }
      } catch {
        // Keep browser-inferred country fallback
      }
      if (!active) return;
      if (slotSeed === undefined && rotatedSeed === null) {
        setRotatedSeed(nextAffiliateSlotSeed());
        return;
      }
      const remote = await fetchGatewayAffiliateOffer(priorityClub.name, cc, optOut);
      if (active) {
        if (remote?.destination_url) {
          setOffer(remote);
        } else if (optOut) {
          setOffer({
            network: 'house_pro',
            title: SITE_PRO_NAME,
            subtitle: 'Ad-free viewing, tactical stats & club alerts',
            cta: 'Go Pro',
            destination_url: '/settings',
            disclosure: SITE_PRO_NAME,
            is_sponsored: false,
            country_code: cc,
          });
        } else {
          setOffer(buildRegionalFallbackOffer(priorityClub.name, cc));
        }
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [priorityClub.name, optOut, slotSeed, rotatedSeed]);

  const visualUrl = offer.image_url || resolveClubKitPhoto(priorityClub.name, priorityClub.crestUrl);
  const badgeText = optOut ? 'Pro Access' : priorityClub.isMyClub ? 'My Club Drop' : 'Matchday Kit';
  const headline = optOut ? offer.title : `${priorityClub.name} 26/27 Kit`;

  return (
    <aside
      aria-label="Sponsored partner gear"
      style={!optOut ? { borderColor: `${priorityClub.accentHex}66`, backgroundImage: `radial-gradient(circle at 12% 45%, ${priorityClub.accentHex}29, transparent 58%)` } : undefined}
      className={`relative w-full rounded-2xl bg-[#101217] border border-[#DFFF00]/30 ${compact ? 'p-3.5' : 'p-4'} flex flex-col justify-between gap-2.5 overflow-hidden ${className}`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="w-14 h-14 rounded-xl bg-black/35 border border-white/10 flex items-center justify-center shrink-0 overflow-hidden -rotate-6 shadow-md">
          {visualUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={visualUrl} alt={headline} className="w-full h-full object-contain p-1.5" />
          ) : (
            <ShoppingBag className="w-6 h-6 text-[#DFFF00]" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs">
            <span className="px-2 py-0.5 rounded-full bg-[#DFFF00]/15 text-[#DFFF00] font-black uppercase tracking-wider">
              {badgeText}
            </span>
            <span className="text-slate-400 font-medium">Partner</span>
          </div>
          <p className="text-sm sm:text-base font-black text-white truncate mt-1">{headline}</p>
          <p className="text-xs text-slate-300 truncate">{offer.subtitle}</p>
        </div>
        <a
          href={offer.destination_url}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#DFFF00] text-[#0A0A0C] text-xs font-black hover:brightness-95 transition shadow-sm"
        >
          <span>{offer.cta || 'Shop Shopee'}</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
      <p className="text-xs text-slate-400 leading-tight">{offer.disclosure}</p>
    </aside>
  );
}
