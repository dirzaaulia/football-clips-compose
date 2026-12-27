import React from 'react';
import Link from 'next/link';
import { BookOpen, ChevronRight, Clock, Compass, Calendar } from 'lucide-react';
import type { UnifiedArticleItem } from '@/lib/unified-articles';
import ArticleTacticalBanner, { resolveEditorialImage } from '@/components/articles/ArticleTacticalBanner';

function LeadCard({ item }: { item: UnifiedArticleItem }) {
  const cover = item.kind === 'data'
    ? `/editorial/covers/${item.slug}.svg`
    : resolveEditorialImage(item.slug, item.heroImage, item.relatedLeague, item.category);
  return (
    <article className="lg:col-span-7 rounded-3xl bg-[#121316] border border-white/10 hover:border-[#DFFF00]/40 transition-all overflow-hidden flex flex-col justify-between p-4 sm:p-5 space-y-4 shadow-xl">
      <Link href={`/articles/${item.slug}`} className="block">
        {item.kind === 'data' ? (
          <div className="w-full aspect-[1200/630] rounded-2xl overflow-hidden border border-white/10 bg-[#0B0C10]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cover} alt={item.title} width={1200} height={630} loading="lazy" className="w-full h-full object-cover" />
          </div>
        ) : (
          <ArticleTacticalBanner slug={item.slug} category={item.category} relatedLeague={item.relatedLeague} title={item.title} heroImage={item.heroImage} />
        )}
      </Link>
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-3 text-xs font-tech text-[#A1A1AA]">
          <span className="font-bold text-[#DFFF00] uppercase">{item.category}</span>
          <span>•</span>
          <span className="inline-flex items-center gap-1"><Clock className="w-3 h-3" />{item.readTime}</span>
          <span>•</span>
          <span>By {item.authorName}</span>
        </div>
        <h3 className="text-xl sm:text-2xl font-extrabold text-white leading-snug hover:text-[#DFFF00] transition-colors">
          <Link href={`/articles/${item.slug}`}>{item.title}</Link>
        </h3>
        <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed line-clamp-3">{item.excerpt}</p>
        <Link href={`/articles/${item.slug}`} className="pt-1 text-xs font-tech font-bold text-[#DFFF00] underline underline-offset-2 hover:text-white inline-flex items-center gap-1">
          <span>Read article</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </article>
  );
}

function SecondaryCard({ item }: { item: UnifiedArticleItem }) {
  return (
    <article className="flex-1 p-4 sm:p-5 rounded-2xl bg-[#121316] border border-white/10 hover:border-[#DFFF00]/40 transition-all flex flex-col justify-between gap-2.5">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs font-tech font-bold">
          <span className="text-[#DFFF00] uppercase tracking-wider">{item.category}</span>
          <span className="text-[#A1A1AA] inline-flex items-center gap-1"><Clock className="w-3 h-3" />{item.readTime}</span>
        </div>
        <h3 className="text-sm sm:text-base font-extrabold text-white leading-snug hover:text-[#DFFF00] transition-colors line-clamp-2">
          <Link href={`/articles/${item.slug}`}>{item.title}</Link>
        </h3>
        <p className="text-xs text-[#A1A1AA] line-clamp-2 leading-relaxed">{item.excerpt}</p>
      </div>
      <div className="flex items-center justify-between text-xs font-tech text-[#A1A1AA] pt-2 border-t border-white/5">
        <span className="inline-flex items-center gap-1"><Compass className="w-3 h-3 text-[#38BDF8]" />{item.relatedLeague}</span>
        <Link href={`/articles/${item.slug}`} className="font-bold text-[#DFFF00] underline underline-offset-2 hover:text-white inline-flex items-center gap-0.5">
          <span>Read</span>
          <ChevronRight className="w-3 h-3" />
        </Link>
      </div>
    </article>
  );
}

function CompactArticleCard({ item }: { item: UnifiedArticleItem }) {
  return (
    <article className="p-4 rounded-2xl bg-[#121316] border border-white/10 hover:border-[#DFFF00]/40 transition-all flex flex-col justify-between gap-2">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs font-tech font-bold">
          <span className="text-[#DFFF00] uppercase tracking-wider">{item.category}</span>
          <span className="text-[#A1A1AA]">{item.readTime}</span>
        </div>
        <h3 className="text-sm font-bold text-white leading-snug hover:text-[#DFFF00] transition-colors">
          <Link href={`/articles/${item.slug}`}>{item.title}</Link>
        </h3>
        <p className="text-xs text-[#A1A1AA] line-clamp-3 leading-relaxed">{item.excerpt}</p>
      </div>
      <Link href={`/articles/${item.slug}`} className="text-xs font-tech font-bold text-[#DFFF00] hover:text-white inline-flex items-center gap-0.5 pt-1">
        <span>Read article</span>
        <ChevronRight className="w-3 h-3" />
      </Link>
    </article>
  );
}

export default function HomeEditorialHero({ items, totalCount }: { items: UnifiedArticleItem[]; totalCount: number }) {
  if (!items || items.length === 0) return null;
  const lead = items[0];
  const secondary = items.slice(1, 4);
  const moreReads = items.slice(4, 10);
  return (
    <section id="articles" className="scroll-mt-14 max-w-[1600px] w-full mx-auto px-3.5 sm:px-6 lg:px-8 2xl:px-10 pt-6 pb-4 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-tech font-bold uppercase tracking-widest text-[#DFFF00]">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Match Reports, Stats &amp; Rivalries</span>
          </div>
          <h2 className="font-scoreboard text-2xl sm:text-4xl text-white uppercase tracking-wider leading-none">
            Latest Articles &amp; Match Reports
          </h2>
          <p className="text-xs sm:text-sm text-[#A1A1AA] max-w-2xl leading-relaxed font-tech">
            Plain-English match recaps, league reviews, and recent head-to-head numbers across major football competitions.
          </p>
        </div>
        <div className="flex items-center gap-2.5 text-xs font-tech shrink-0">
          <Link href="/articles" className="px-3.5 py-2 rounded-xl bg-[#DFFF00] text-[#0A0A0C] font-bold hover:bg-[#cbe800] transition inline-flex items-center gap-1">
            <span>All {totalCount} Articles</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
          <Link href="/fixtures" className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white border border-white/10 font-bold transition inline-flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#DFFF00]" />
            <span>Fixtures</span>
          </Link>
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <LeadCard item={lead} />
        <div className="lg:col-span-5 flex flex-col justify-between gap-4">
          {secondary.map((item) => <SecondaryCard key={item.slug} item={item} />)}
        </div>
      </div>
      {moreReads.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
          {moreReads.map((item) => <CompactArticleCard key={item.slug} item={item} />)}
        </div>
      )}
    </section>
  );
}
