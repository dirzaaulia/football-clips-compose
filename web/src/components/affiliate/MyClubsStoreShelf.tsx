'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ShoppingBag, Star, ExternalLink, ArrowRight } from 'lucide-react';
import GlassLogoBadge from '@/components/common/GlassLogoBadge';
import { useMyClubs } from '@/hooks/useMyClubs';
import { useSupportedClubs } from '@/hooks/useSupportedClubs';
import { useUserRegion } from '@/hooks/useUserRegion';
import {
  buildClubGearUrl,
  resolveClubKitPhoto,
  resolveAmazonMarketplace,
  AMAZON_AFFILIATE_DISCLOSURE,
} from '@/lib/affiliate/amazon';

interface MyClubsStoreShelfProps {
  onOpenMyClubs?: () => void;
  className?: string;
}

export default function MyClubsStoreShelf({
  onOpenMyClubs,
  className = '',
}: MyClubsStoreShelfProps) {
  const { favoriteClubs } = useMyClubs();
  const allClubs = useSupportedClubs();
  const { country } = useUserRegion();
  const marketplace = resolveAmazonMarketplace(country);

  const followedClubs = React.useMemo(() => {
    return allClubs.filter((c) => favoriteClubs.has(c.id));
  }, [allClubs, favoriteClubs]);

  if (followedClubs.length === 0) {
    return (
      <div className={`p-4 rounded-2xl bg-[#121316] border border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs ${className}`}>
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-[#DFFF00]/15 text-[#DFFF00] border border-[#DFFF00]/30">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-extrabold text-white text-sm">Personalized Club Stores</h4>
            <p className="text-white/70 text-xs font-tech">Follow your favorite clubs in My Clubs to unlock direct official gear and kit stores.</p>
          </div>
        </div>
        {onOpenMyClubs && (
          <button
            onClick={onOpenMyClubs}
            className="px-4 py-2 rounded-xl bg-[#DFFF00] hover:brightness-95 text-[#0A0A0C] font-black transition-all shrink-0 cursor-pointer shadow-[0_0_12px_rgba(223,255,0,0.25)]"
          >
            Select My Clubs
          </button>
        )}
      </div>
    );
  }

  return (
    <section className={`space-y-3.5 my-6 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-white/10">
        <div className="flex items-center gap-2">
          <ShoppingBag className="w-4 h-4 text-[#DFFF00]" />
          <h2 className="font-scoreboard text-lg sm:text-xl uppercase text-white tracking-wider">
            My Clubs Official Stores &amp; Match Gear
          </h2>
          <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#DFFF00]/15 text-[#DFFF00] border border-[#DFFF00]/30">
            {followedClubs.length} Followed
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden sm:inline text-xs text-white/65 font-tech">
            {marketplace}
          </span>
          <Link
            href="/store"
            className="flex items-center gap-1 text-xs font-tech font-bold text-[#DFFF00] hover:underline transition-colors"
          >
            <span>All Stores</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Cards Shelf */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {followedClubs.map((club) => {
          const jerseyPhoto = resolveClubKitPhoto(club.name, club.crest_url);
          const affiliateUrl = buildClubGearUrl(club.name, 'jersey', country);
          const isCustomPhoto = jerseyPhoto && jerseyPhoto !== club.crest_url;

          return (
            <a
              key={club.id}
              href={affiliateUrl}
              target="_blank"
              rel="noopener noreferrer sponsored"
              className="group bg-[#121316] hover:bg-[#1A1C22] border border-white/10 hover:border-[#DFFF00]/40 rounded-2xl p-3.5 transition-all shadow-sm hover:shadow-[0_0_20px_rgba(223,255,0,0.1)] flex flex-col justify-between"
            >
              <div>
                <div className="relative w-full h-32 rounded-xl bg-gradient-to-b from-[#0A0A0C] to-[#1A1C22] border border-white/10 flex items-center justify-center overflow-hidden mb-3">
                  {isCustomPhoto ? (
                    <Image
                      src={jerseyPhoto}
                      alt={`${club.name} Kit`}
                      fill
                      className="object-contain p-2 group-hover:scale-105 transition-transform duration-300"
                      unoptimized
                    />
                  ) : club.crest_url ? (
                    <div className="group-hover:scale-105 transition-transform">
                      <GlassLogoBadge
                        src={club.crest_url}
                        alt={club.name}
                        size={56}
                      />
                    </div>
                  ) : (
                    <ShoppingBag className="w-8 h-8 text-[#DFFF00]/40" />
                  )}

                  {club.crest_url && isCustomPhoto && (
                    <div className="absolute top-2 right-2">
                      <GlassLogoBadge
                        src={club.crest_url}
                        alt=""
                        size={28}
                      />
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <h4 className="text-xs sm:text-sm font-bold text-white group-hover:text-[#DFFF00] transition-colors line-clamp-1">
                    {club.name}
                  </h4>
                  <span className="text-xs text-white/70 font-tech uppercase tracking-wider font-semibold block">
                    {club.competition_name || 'Official Store'}
                  </span>
                  <div className="flex items-center gap-1.5 text-xs text-white/75 pt-1">
                    <div className="flex items-center text-amber-400">
                      <Star className="w-3 h-3 fill-current" />
                      <span className="font-bold ml-1 text-white">4.8</span>
                    </div>
                    <span>•</span>
                    <span className="text-[#DFFF00] font-semibold">Authentic Gear</span>
                  </div>
                </div>
              </div>

              <div className="mt-3.5 w-full py-2 px-3 rounded-xl bg-[#1A1C22] group-hover:bg-[#DFFF00] text-[#DFFF00] group-hover:text-[#0A0A0C] border border-white/10 group-hover:border-[#DFFF00] flex items-center justify-center gap-1.5 text-xs font-bold transition-all">
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Visit Store on Amazon</span>
                <ExternalLink className="w-3 h-3" />
              </div>
            </a>
          );
        })}
      </div>

      <p className="text-xs text-white/55 leading-relaxed pt-1">
        {AMAZON_AFFILIATE_DISCLOSURE}
      </p>
    </section>
  );
}
