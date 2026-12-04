'use client';

import React, { useEffect, useState } from 'react';
import { ExternalLink, ShoppingBag } from 'lucide-react';
import {
  buildRegionalFallbackOffer,
  fetchGatewayAffiliateOffer,
  GatewayAffiliateOffer,
  inferBrowserCountry,
} from '@/lib/affiliate/amazon';
import { API_GATEWAY_URL } from '@/lib/site-config';

interface AffiliateFallbackBannerProps {
  club?: string;
  compact?: boolean;
  className?: string;
}

export default function AffiliateFallbackBanner({
  club,
  compact = false,
  className = '',
}: AffiliateFallbackBannerProps) {
  const [offer, setOffer] = useState<GatewayAffiliateOffer>(() =>
    buildRegionalFallbackOffer(club, inferBrowserCountry()),
  );

  useEffect(() => {
    let active = true;
    async function load() {
      let cc = inferBrowserCountry();
      try {
        const geoRes = await fetch(`${API_GATEWAY_URL}/v1/geo`, { signal: AbortSignal.timeout(2_000) });
        if (geoRes.ok) {
          const geo = (await geoRes.json()) as { country_code?: string };
          if (geo.country_code && geo.country_code.length === 2) cc = geo.country_code.toUpperCase();
        }
      } catch {
        // Keep browser-inferred country fallback
      }
      const remote = await fetchGatewayAffiliateOffer(club || '', cc, false);
      if (active) {
        setOffer(remote?.destination_url ? remote : buildRegionalFallbackOffer(club, cc));
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [club]);

  return (
    <aside
      aria-label="Sponsored partner gear"
      className={`w-full rounded-2xl bg-[#121316] border border-[#DFFF00]/30 ${compact ? 'p-3' : 'p-4'} flex flex-col justify-between gap-2 ${className}`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-[#DFFF00]">
            <ShoppingBag className="w-3 h-3 shrink-0" />
            <span>Sponsored Partner</span>
          </div>
          <p className="text-sm font-extrabold text-white truncate mt-0.5">{offer.title}</p>
          <p className="text-xs text-slate-400 truncate">{offer.subtitle}</p>
        </div>
        <a
          href={offer.destination_url}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#DFFF00] text-[#0A0A0C] text-xs font-extrabold hover:brightness-95 transition"
        >
          <span>{offer.cta || 'Shop Gear'}</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
      <p className="text-[10px] text-slate-500 leading-tight">{offer.disclosure}</p>
    </aside>
  );
}
