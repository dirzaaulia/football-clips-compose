import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Sparkles, ArrowRight, BookOpen, Clock } from 'lucide-react';
import AdSenseBanner from '@/components/ads/AdSenseBanner';
import { getPublishedArticles, EditorialArticle } from '@/lib/editorial-repository';
import { resolveEditorialImage } from '@/components/articles/ArticleTacticalBanner';

export const metadata: Metadata = {
  title: 'Match Reports & Football Guides | Football Highlights & Clips',
  description:
    'Honest, easy-to-read football match recaps, key match moments, and league guides from a neutral supporter perspective.',
  alternates: {
    canonical: '/articles',
  },
};

export default async function ArticlesPage() {
  const editorialArticles: EditorialArticle[] = await getPublishedArticles();

  return (
    <div className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 2xl:px-10 py-6 space-y-8">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#121316] via-[#1A1C22] to-[#121316] border border-white/10 p-6 sm:p-8 shadow-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="absolute -top-16 -left-16 w-56 h-56 bg-[#DFFF00]/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 space-y-2.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-tech font-bold uppercase tracking-wider bg-[#DFFF00]/15 text-[#DFFF00] border border-[#DFFF00]/30 shadow-sm">
              <Sparkles className="w-3.5 h-3.5" />
              Match Reports
            </span>
            <span className="text-xs text-white/60 font-tech font-bold">
              Plain-English Recaps &amp; Guides
            </span>
          </div>

          <h1 className="font-scoreboard text-2xl sm:text-4xl uppercase text-white tracking-wider leading-tight">
            Match Reports &amp; Football Guides
          </h1>

          <p className="text-xs sm:text-sm text-white/70 font-tech leading-relaxed">
            Straightforward post-match recaps, key moments, and everyday football guides across major European leagues—no heavy jargon, just the game.
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap lg:flex-col gap-2.5 shrink-0 self-start lg:self-auto">
          <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#0A0A0C]/80 border border-white/10 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-[#DFFF00]" />
            <span className="font-tech text-xs text-white/90 font-bold">
              {editorialArticles.length} Published Reports
            </span>
          </div>
          <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#0A0A0C]/80 border border-white/10 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span className="font-tech text-xs text-white/90 font-bold">
              Independent Fan Project
            </span>
          </div>
        </div>
      </section>

      <AdSenseBanner slotId="5616816386" format="horizontal" />

      <section className="space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#DFFF00]" />
            <h2 className="font-scoreboard text-2xl text-white uppercase tracking-wider">
              Latest Match Reports
            </h2>
          </div>
          <span className="text-xs text-[#DFFF00] font-tech uppercase tracking-wider font-bold">
            Reports &amp; Guides
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {editorialArticles.map((art) => (
            <Link
              key={art.slug}
              href={`/articles/${art.slug}`}
              className="group bg-[#1A1C22] hover:bg-[#252830] border border-white/10 hover:border-[#DFFF00]/40 rounded-2xl overflow-hidden transition-all flex flex-col justify-between cursor-pointer shadow-lg"
            >
              <div className="w-full aspect-[1200/630] bg-[#0B0C10] overflow-hidden border-b border-white/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={resolveEditorialImage(art.slug, art.heroImage, art.relatedLeague, art.category)}
                  alt={`${art.relatedLeague} — ${art.title}`}
                  width={1200}
                  height={630}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-xs text-white/50 mb-2.5">
                    <span className="font-tech font-bold text-[#DFFF00] uppercase tracking-wider text-xs">
                      {art.category}
                    </span>
                    <span className="flex items-center gap-1 font-tech">
                      <Clock className="w-3 h-3" />
                      {art.readTime}
                    </span>
                  </div>

                  <h3 className="font-tech text-base font-bold text-white group-hover:text-[#DFFF00] transition-colors mb-2 leading-snug">
                    {art.title}
                  </h3>

                  <p className="text-xs text-white/60 line-clamp-3 leading-relaxed mb-4">
                    {art.excerpt}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-white/5 text-xs text-white/50">
                  <span>By {art.author.name}</span>
                  <span className="flex items-center gap-1 font-tech font-bold text-[#DFFF00] group-hover:translate-x-1 transition-transform">
                    Read Report <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
