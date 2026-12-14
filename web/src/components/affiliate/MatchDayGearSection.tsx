'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { ShoppingBag, ShieldCheck, ExternalLink } from 'lucide-react';
import GlassLogoBadge from '@/components/common/GlassLogoBadge';
import { useUserRegion } from '@/hooks/useUserRegion';
import { useMerchandisePreference } from '@/hooks/useMerchandisePreference';
import {
  buildClubGearUrl,
  fetchGatewayAffiliateOffer,
  GatewayAffiliateOffer,
  resolveClubKitPhoto,
  resolveMarketplaceLabel,
  AMAZON_AFFILIATE_DISCLOSURE,
} from '@/lib/affiliate/amazon';
import { resolveClubAccentHex } from '@/lib/affiliate/clubSelector';
import { AFFILIATE_SUPPORT_DISCLOSURE } from '@/lib/site-config';

interface MatchDayGearSectionProps {
  homeName: string;
  homeCrest?: string | null;
  awayName: string;
  awayCrest?: string | null;
  className?: string;
}

export default function MatchDayGearSection({
  homeName,
  homeCrest,
  awayName,
  awayCrest,
  className = '',
}: MatchDayGearSectionProps) {
  const { isMerchandiseEnabled } = useMerchandisePreference();
  const { country } = useUserRegion();
  const isIndonesia = (country || '').toUpperCase() === 'ID';
  const marketplace = resolveMarketplaceLabel(country);

  if (!isMerchandiseEnabled) {
    return null;
  }

  return (
    <section className={`bg-[#121316] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xl ${className}`}>
      <GearSectionHeader marketplace={marketplace} />

      {/* Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <TeamMerchandiseCard
          teamName={homeName}
          crestUrl={homeCrest}
          country={country}
        />
        <TeamMerchandiseCard
          teamName={awayName}
          crestUrl={awayCrest}
          country={country}
        />
      </div>

      {/* Compliance Disclosure */}
      <p className="text-xs font-tech text-white/50 leading-relaxed pt-1">
        {isIndonesia ? AFFILIATE_SUPPORT_DISCLOSURE : AMAZON_AFFILIATE_DISCLOSURE}
      </p>
    </section>
  );
}

function TeamMerchandiseCard({
  teamName,
  crestUrl,
  country,
}: {
  teamName: string;
  crestUrl?: string | null;
  country: string | null;
}) {
  const [offer, setOffer] = useState<GatewayAffiliateOffer | null>(null);
  useEffect(() => {
    let active = true;
    void fetchGatewayAffiliateOffer(teamName, country).then((res) => {
      if (active && res && res.network !== 'house_pro') setOffer(res);
    });
    return () => {
      active = false;
    };
  }, [teamName, country]);

  const jerseyPhoto = resolveClubKitPhoto(teamName, crestUrl);
  const affiliateUrl = offer?.destination_url || buildClubGearUrl(teamName, 'jersey', country);
  const ctaLabel = offer?.cta || 'Shop Shopee';
  const accentHex = resolveClubAccentHex(teamName);

  return (
    <a
      href={affiliateUrl}
      target="_blank"
      rel="noopener noreferrer sponsored"
      style={{ borderColor: `${accentHex}55` }}
      className="group block bg-[#0E1015] hover:bg-[#171922] border rounded-2xl p-3.5 transition-all shadow-sm hover:shadow-[0_0_24px_rgba(223,255,0,0.14)] flex flex-col justify-between cursor-pointer"
    >
      <div>
        <KitImageFrame teamName={teamName} crestUrl={crestUrl} jerseyPhoto={jerseyPhoto} accentHex={accentHex} />

        <KitTitleBlock teamName={teamName} />
      </div>

      {/* CTA Button */}
      <div className="mt-3.5 w-full py-2.5 px-4 rounded-full bg-[#DFFF00] group-hover:bg-[#cbe800] text-[#0A0A0C] font-tech text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-[0_0_12px_rgba(223,255,0,0.25)] transition-all">
        <ShoppingBag className="w-3.5 h-3.5 fill-[#0A0A0C]" />
        <span>{ctaLabel}</span>
        <ExternalLink className="w-3 h-3" />
      </div>
    </a>
  );
}

function KitTitleBlock({ teamName }: { teamName: string }) {
  return (
    <div className="space-y-1">
      <h4 className="text-sm font-tech font-bold text-white group-hover:text-[#DFFF00] transition-colors line-clamp-2 leading-tight">
        {teamName} 26/27 Matchday Kit
      </h4>
      <div className="flex items-center gap-1.5 text-xs font-tech text-white/60">
        <span className="inline-flex items-center gap-1 text-[#DFFF00] font-semibold">
          <ShieldCheck className="w-3.5 h-3.5" /> Official Partner
        </span>
        <span>•</span>
        <span className="text-[#38BDF8] font-semibold">26/27 Collection</span>
      </div>
    </div>
  );
}

interface KitImageFrameProps {
  teamName: string;
  crestUrl?: string | null;
  jerseyPhoto: string | null | undefined;
  accentHex: string;
}

function KitImageFrame({ teamName, crestUrl, jerseyPhoto, accentHex }: KitImageFrameProps) {
  const [imgError, setImgError] = useState(false);
  const isCustomPhoto = Boolean(jerseyPhoto && jerseyPhoto !== crestUrl && !imgError);
  return (
    <div
      style={{ backgroundImage: `radial-gradient(circle at 50% 45%, ${accentHex}38, rgba(16,18,23,0.96) 72%)` }}
      className="relative w-full h-36 rounded-xl border border-white/10 flex items-center justify-center overflow-hidden mb-3"
    >
      <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-black/65 border border-white/15 text-xs font-bold text-white">
        26/27 KIT
      </span>
      {isCustomPhoto && jerseyPhoto ? (
        <Image
          src={jerseyPhoto}
          alt={`${teamName} Official Jersey`}
          fill
          className="object-contain p-2 -rotate-3 group-hover:scale-105 group-hover:rotate-0 transition-transform duration-300"
          onError={() => setImgError(true)}
          unoptimized
        />
      ) : crestUrl ? (
        <div className="-rotate-3 group-hover:scale-110 group-hover:rotate-0 transition-transform duration-300">
          <GlassLogoBadge src={crestUrl} alt={teamName} size={72} />
        </div>
      ) : (
        <ShoppingBag className="w-10 h-10 text-white/30" />
      )}

      {crestUrl && isCustomPhoto && (
        <div className="absolute top-2.5 right-2.5">
          <GlassLogoBadge src={crestUrl} alt="" size={28} />
        </div>
      )}
    </div>
  );
}

function GearSectionHeader({ marketplace }: { marketplace: string }) {
  return (
    <div className="flex items-center justify-between border-b border-white/10 pb-3">
      <div className="flex items-center gap-2">
        <ShoppingBag className="w-4 h-4 text-[#DFFF00]" />
        <h3 className="text-xs sm:text-sm font-scoreboard text-white tracking-wider uppercase">
          Match-Day Fan Gear &amp; Official Kits
        </h3>
      </div>
      <span className="text-xs font-tech font-bold px-2.5 py-0.5 rounded-full bg-[#1A1C22] text-[#DFFF00] border border-[#DFFF00]/30 uppercase">
        {marketplace}
      </span>
    </div>
  );
}
