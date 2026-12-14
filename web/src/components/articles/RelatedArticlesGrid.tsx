import React from 'react';
import Link from 'next/link';
import { ChevronRight, Clock } from 'lucide-react';
import { EditorialArticle } from '@/lib/editorial-repository';

interface RelatedArticlesGridProps {
  articles: EditorialArticle[];
}

export default function RelatedArticlesGrid({ articles }: RelatedArticlesGridProps) {
  if (!articles || articles.length === 0) return null;

  return (
    <section className="my-10 pt-8 border-t border-white/10 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-scoreboard text-xl sm:text-2xl text-white uppercase tracking-wider">
          Related Tactical Dossiers
        </h2>
        <Link
          href="/articles"
          className="text-xs font-tech font-bold text-[#DFFF00] underline underline-offset-2 hover:text-white inline-flex items-center gap-1"
        >
          <span>All Dossiers</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {articles.map((art) => (
          <Link
            key={art.slug}
            href={`/articles/${art.slug}`}
            className="p-4 rounded-2xl bg-[#121316] border border-white/10 hover:border-[#DFFF00]/40 transition-all flex flex-col justify-between gap-3 group"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[10px] font-tech font-bold">
                <span className="text-[#DFFF00] uppercase">{art.category}</span>
                <span className="text-[#A1A1AA] inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {art.readTime}
                </span>
              </div>
              <h3 className="text-sm font-bold text-white group-hover:text-[#DFFF00] transition-colors line-clamp-2 leading-snug">
                {art.title}
              </h3>
              <p className="text-xs text-[#A1A1AA] line-clamp-2 leading-relaxed">
                {art.excerpt}
              </p>
            </div>
            <span className="text-[11px] font-tech font-bold text-[#DFFF00] inline-flex items-center gap-1">
              Read analysis <ChevronRight className="w-3 h-3" />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
