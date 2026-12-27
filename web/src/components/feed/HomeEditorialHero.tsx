import React from 'react';
import Link from 'next/link';
import { BookOpen, ChevronRight, Clock, Compass, Calendar } from 'lucide-react';
import { EditorialArticle } from '@/lib/editorial-repository';
import ArticleTacticalBanner from '@/components/articles/ArticleTacticalBanner';

interface HomeEditorialHeroProps {
  articles: EditorialArticle[];
  totalCount: number;
}

export default function HomeEditorialHero({ articles, totalCount }: HomeEditorialHeroProps) {
  if (!articles || articles.length === 0) return null;

  const lead = articles[0];
  const secondary = articles.slice(1, 4);
  const moreReads = articles.slice(4, 10);

  return (
    <section className="max-w-[1600px] w-full mx-auto px-3.5 sm:px-6 lg:px-8 2xl:px-10 pt-5 pb-4 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-tech font-bold uppercase tracking-widest text-[#DFFF00]">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Latest Match Reports</span>
          </div>
          <h1 className="font-scoreboard text-2xl sm:text-4xl text-white uppercase tracking-wider leading-none">
            Match Reports, Highlights &amp; Scores
          </h1>
          <p className="text-xs sm:text-sm text-[#A1A1AA] max-w-2xl leading-relaxed font-tech">
            Neutral, plain-English recaps of recent football matches alongside official club and league highlights, fixtures in your local time, and live tables.
          </p>
        </div>
        <div className="flex items-center gap-2.5 text-xs font-tech shrink-0">
          <Link
            href="/articles"
            className="px-3.5 py-2 rounded-xl bg-[#DFFF00] text-[#0A0A0C] font-bold hover:bg-[#cbe800] transition inline-flex items-center gap-1"
          >
            <span>All {totalCount} Reports</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            href="/fixtures"
            className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white border border-white/10 font-bold transition inline-flex items-center gap-1.5"
          >
            <Calendar className="w-3.5 h-3.5 text-[#DFFF00]" />
            <span>Fixtures</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <article className="lg:col-span-7 rounded-3xl bg-[#121316] border border-white/10 hover:border-[#DFFF00]/40 transition-all overflow-hidden flex flex-col justify-between p-4 sm:p-5 space-y-4 shadow-xl">
          <Link href={`/articles/${lead.slug}`} className="block">
            <ArticleTacticalBanner
              slug={lead.slug}
              category={lead.category}
              relatedLeague={lead.relatedLeague}
              title={lead.title}
              heroImage={lead.heroImage}
            />
          </Link>
          <div className="space-y-2.5">
            <div className="flex items-center gap-3 text-xs font-tech text-[#A1A1AA]">
              <span className="font-bold text-[#DFFF00] uppercase">{lead.category}</span>
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {lead.readTime}
              </span>
              <span>•</span>
              <span>By {lead.author.name}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white leading-snug hover:text-[#DFFF00] transition-colors">
              <Link href={`/articles/${lead.slug}`}>{lead.title}</Link>
            </h2>
            <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed line-clamp-3">
              {lead.excerpt}
            </p>
            <div className="pt-2">
              <Link
                href={`/articles/${lead.slug}`}
                className="text-xs font-tech font-bold text-[#DFFF00] underline underline-offset-2 hover:text-white inline-flex items-center gap-1"
              >
                <span>Read full match report</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </article>

        <div className="lg:col-span-5 flex flex-col justify-between gap-4">
          {secondary.map((art) => (
            <article
              key={art.slug}
              className="flex-1 p-4 sm:p-5 rounded-2xl bg-[#121316] border border-white/10 hover:border-[#DFFF00]/40 transition-all flex flex-col justify-between gap-2.5"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-tech font-bold">
                  <span className="text-[#DFFF00] uppercase tracking-wider">{art.category}</span>
                  <span className="text-[#A1A1AA] inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {art.readTime}
                  </span>
                </div>
                <h3 className="text-sm sm:text-base font-extrabold text-white leading-snug hover:text-[#DFFF00] transition-colors line-clamp-2">
                  <Link href={`/articles/${art.slug}`}>{art.title}</Link>
                </h3>
                <p className="text-xs text-[#A1A1AA] line-clamp-2 leading-relaxed">{art.excerpt}</p>
              </div>
              <div className="flex items-center justify-between text-xs font-tech text-[#A1A1AA] pt-2 border-t border-white/5">
                <span className="inline-flex items-center gap-1">
                  <Compass className="w-3 h-3 text-[#38BDF8]" />
                  {art.relatedLeague}
                </span>
                <Link
                  href={`/articles/${art.slug}`}
                  className="font-bold text-[#DFFF00] underline underline-offset-2 hover:text-white inline-flex items-center gap-0.5"
                >
                  <span>Read report</span>
                  <ChevronRight className="w-3 h-3" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>

      {moreReads.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
          {moreReads.map((art) => (
            <article
              key={art.slug}
              className="p-4 rounded-2xl bg-[#121316] border border-white/10 hover:border-[#DFFF00]/40 transition-all flex flex-col justify-between gap-2"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-tech font-bold">
                  <span className="text-[#DFFF00] uppercase tracking-wider">{art.relatedLeague}</span>
                  <span className="text-[#A1A1AA]">{art.readTime}</span>
                </div>
                <h3 className="text-sm font-bold text-white leading-snug hover:text-[#DFFF00] transition-colors">
                  <Link href={`/articles/${art.slug}`}>{art.title}</Link>
                </h3>
                <p className="text-xs text-[#A1A1AA] line-clamp-3 leading-relaxed">{art.excerpt}</p>
              </div>
              <Link
                href={`/articles/${art.slug}`}
                className="text-xs font-tech font-bold text-[#DFFF00] hover:text-white inline-flex items-center gap-0.5 pt-1"
              >
                <span>Read recap</span>
                <ChevronRight className="w-3 h-3" />
              </Link>
            </article>
          ))}
        </div>
      )}

      <div className="rounded-2xl bg-[#121316]/80 border border-white/10 p-5 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-5 text-xs sm:text-sm text-[#A1A1AA] leading-relaxed font-tech">
        <div className="space-y-1.5">
          <h2 className="text-sm font-bold text-white">What We Cover Every Matchweek</h2>
          <p>
            Follow results and post-match recaps across the Premier League, La Liga, Serie A, Bundesliga, Ligue 1, UEFA Champions League, Europa League, Conference League, domestic cups, and selected international fixtures.
          </p>
        </div>
        <div className="space-y-1.5">
          <h2 className="text-sm font-bold text-white">Neutral Reports From Real Events</h2>
          <p>
            Every match recap stays strictly third-person and neutral—no club bias and no made-up storylines. Reports highlight key goals, saves, substitutions, and standout players verified from public ESPN match records and commentary.
          </p>
        </div>
        <div className="space-y-1.5">
          <h2 className="text-sm font-bold text-white">Official Video Links Only</h2>
          <p>
            We never host or re-upload video files. Highlights are embedded via the official YouTube Player API from club, league, and rights-holder channels, with region-aware alternatives when a clip is blocked in your country.
          </p>
        </div>
      </div>
    </section>
  );
}
