'use client';

import React from 'react';
import { ShieldCheck, Sparkles, ShoppingBag, Star } from 'lucide-react';
import ClubStoreCard, { StoreKitCategory } from '@/components/store/ClubStoreCard';
import { AMAZON_AFFILIATE_DISCLOSURE } from '@/lib/affiliate/amazon';
import { SITE_NAME } from '@/lib/site-config';
import type { SupportedClub } from '@/hooks/useSupportedClubs';

export function StoreFollowedSection({
  followedClubs,
  country,
  selectedCategory,
}: {
  followedClubs: SupportedClub[];
  country?: string | null;
  selectedCategory: StoreKitCategory;
}) {
  if (followedClubs.length === 0) return null;
  return (
    <section className="space-y-4 bg-[#1B1B1F] border border-white/10 rounded-xl p-5 shadow-lg">
      <div className="flex items-center justify-between pb-2 border-b border-white/5">
        <div className="flex items-center gap-2">
          <Star className="w-4 h-4 text-[#DFFF00] fill-[#DFFF00]" />
          <h2 className="font-scoreboard text-xl text-white uppercase tracking-wider">
            My Followed Clubs Official Locker
          </h2>
        </div>
        <span className="font-tech text-xs font-bold text-[#DFFF00]">{followedClubs.length} Clubs</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {followedClubs.map((club) => (
          <ClubStoreCard
            key={club.id}
            club={club}
            country={country}
            category={selectedCategory}
            isFavorite
          />
        ))}
      </div>
    </section>
  );
}

export function StoreTrustFooter() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-white/10">
      <div className="p-5 rounded-xl bg-[#1B1B1F] border border-white/5 flex items-start gap-4">
        <div className="w-10 h-10 rounded-lg bg-[#DFFF00]/15 border border-[#DFFF00]/30 flex items-center justify-center shrink-0 text-[#DFFF00]">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div>
          <h3 className="font-scoreboard text-lg text-white tracking-wide">
            Regional Storefront Drops
          </h3>
          <p className="text-xs text-white/60 font-tech mt-1 leading-relaxed">
            Every jersey links directly to regional storefronts and club merchandise on Tokopedia, Shopee, or Amazon.
          </p>
        </div>
      </div>

      <div className="p-5 rounded-xl bg-[#1B1B1F] border border-white/5 flex items-start gap-4">
        <div className="w-10 h-10 rounded-lg bg-[#DFFF00]/15 border border-[#DFFF00]/30 flex items-center justify-center shrink-0 text-[#DFFF00]">
          <Sparkles className="w-5 h-5" />
        </div>
        <div>
          <h3 className="font-scoreboard text-lg text-white tracking-wide">
            Matchday Kits &amp; Accessories
          </h3>
          <p className="text-xs text-white/60 font-tech mt-1 leading-relaxed">
            Stadium jerseys, scarves, and collectibles curated per club and league.
          </p>
        </div>
      </div>

      <div className="p-5 rounded-xl bg-[#1B1B1F] border border-white/5 flex items-start gap-4">
        <div className="w-10 h-10 rounded-lg bg-[#DFFF00]/15 border border-[#DFFF00]/30 flex items-center justify-center shrink-0 text-[#DFFF00]">
          <ShoppingBag className="w-5 h-5" />
        </div>
        <div>
          <h3 className="font-scoreboard text-lg text-white tracking-wide">
            Partner Store Buyer Protection
          </h3>
          <p className="text-xs text-white/60 font-tech mt-1 leading-relaxed">
            Affiliate partner links supporting {SITE_NAME}. {AMAZON_AFFILIATE_DISCLOSURE}
          </p>
        </div>
      </div>
    </div>
  );
}
