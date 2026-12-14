import React from 'react';
import Link from 'next/link';
import { BookOpen, ChevronRight, Clock, Compass, BarChart3 } from 'lucide-react';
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

  return (
    <section className="max-w-[1600px] w-full mx-auto px-3.5 sm:px-6 lg:px-8 2xl:px-10 pt-5 pb-4 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-[11px] font-tech font-bold uppercase tracking-widest text-[#DFFF00]">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Football Analysis &amp; Match Reports</span>
          </div>
          <h1 className="font-scoreboard text-2xl sm:text-4xl text-white uppercase tracking-wider leading-none">
            Match Analysis, Reports &amp; Highlights
          </h1>
        </div>
        <div className="flex items-center gap-2.5 text-xs font-tech shrink-0">
          <Link
            href="/articles"
            className="px-3.5 py-2 rounded-xl bg-[#DFFF00] text-[#0A0A0C] font-bold hover:bg-[#cbe800] transition inline-flex items-center gap-1"
          >
            <span>View {totalCount} Articles</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            href="/tools"
            className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white border border-white/10 font-bold transition inline-flex items-center gap-1.5"
          >
            <BarChart3 className="w-3.5 h-3.5 text-[#DFFF00]" />
            <span>H2H Comparator</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Lead Tactical Feature */}
        <article className="lg:col-span-7 rounded-3xl bg-[#121316] border border-white/10 hover:border-[#DFFF00]/40 transition-all overflow-hidden flex flex-col justify-between p-4 sm:p-5 space-y-4 shadow-xl">
          <Link href={`/articles/${lead.slug}`} className="block">
            <ArticleTacticalBanner
              slug={lead.slug}
              category={lead.category}
              relatedLeague={lead.relatedLeague}
              title={lead.title}
            />
          </Link>
          <div className="space-y-2.5">
            <div className="flex items-center gap-3 text-[11px] font-tech text-[#A1A1AA]">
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
                <span>Read complete tactical breakdown</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </article>

        {/* Secondary Dossiers Stack */}
        <div className="lg:col-span-5 flex flex-col justify-between gap-4">
          {secondary.map((art) => (
            <article
              key={art.slug}
              className="flex-1 p-4 sm:p-5 rounded-2xl bg-[#121316] border border-white/10 hover:border-[#DFFF00]/40 transition-all flex flex-col justify-between gap-2.5"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-tech font-bold">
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
              <div className="flex items-center justify-between text-[11px] font-tech text-[#A1A1AA] pt-2 border-t border-white/5">
                <span className="inline-flex items-center gap-1">
                  <Compass className="w-3 h-3 text-[#38BDF8]" />
                  {art.relatedLeague}
                </span>
                <Link
                  href={`/articles/${art.slug}`}
                  className="font-bold text-[#DFFF00] underline underline-offset-2 hover:text-white inline-flex items-center gap-0.5"
                >
                  <span>Read dossier</span>
                  <ChevronRight className="w-3 h-3" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
