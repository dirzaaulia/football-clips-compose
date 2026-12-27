import React from 'react';
import type { Metadata } from 'next';
import { Sparkles } from 'lucide-react';
import AdSenseBanner from '@/components/ads/AdSenseBanner';
import ArticlesCatalogClient from '@/components/articles/ArticlesCatalogClient';
import { getUnifiedArticles } from '@/lib/unified-articles';

export const metadata: Metadata = {
  title: 'Articles, Match Reports & Stats | Football Highlights & Clips',
  description:
    'Plain-English football match reports, league reviews, head-to-head rivalry breakdowns, and everyday guides across major competitions.',
  alternates: { canonical: '/articles' },
};

function ArticlesHero({ totalCount }: { totalCount: number }) {
  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#121316] via-[#1A1C22] to-[#121316] border border-white/10 p-6 sm:p-8 shadow-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
      <div className="absolute -top-16 -left-16 w-56 h-56 bg-[#DFFF00]/10 rounded-full blur-3xl pointer-events-none" />
      <div className="relative z-10 space-y-2.5 max-w-2xl">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-tech font-bold uppercase tracking-wider bg-[#DFFF00]/15 text-[#DFFF00] border border-[#DFFF00]/30 shadow-sm">
            <Sparkles className="w-3.5 h-3.5" />
            Articles &amp; Reports
          </span>
          <span className="text-xs text-white/60 font-tech font-bold">Match Reports, Stats &amp; Rivalries</span>
        </div>
        <h1 className="font-scoreboard text-2xl sm:text-4xl uppercase text-white tracking-wider leading-tight">
          Match Reports, Stats &amp; Guides
        </h1>
        <p className="text-xs sm:text-sm text-white/70 font-tech leading-relaxed">
          Match recaps, league reviews, head-to-head rivalry records, and straightforward football guides across the competitions we follow—no heavy jargon, just the game.
        </p>
      </div>
      <div className="relative z-10 flex flex-wrap lg:flex-col gap-2.5 shrink-0 self-start lg:self-auto">
        <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#0A0A0C]/80 border border-white/10 shadow-sm">
          <span className="w-2 h-2 rounded-full bg-[#DFFF00]" />
          <span className="font-tech text-xs text-white/90 font-bold">{totalCount} Published Articles</span>
        </div>
        <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#0A0A0C]/80 border border-white/10 shadow-sm">
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          <span className="font-tech text-xs text-white/90 font-bold">Independent Fan Project</span>
        </div>
      </div>
    </section>
  );
}

export default async function ArticlesPage() {
  const items = await getUnifiedArticles();
  return (
    <div className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 2xl:px-10 py-6 space-y-8">
      <ArticlesHero totalCount={items.length} />
      <AdSenseBanner slotId="5616816386" format="horizontal" />
      <ArticlesCatalogClient items={items} />
    </div>
  );
}
