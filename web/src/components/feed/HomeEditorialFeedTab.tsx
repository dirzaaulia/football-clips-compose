'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Sparkles, BookOpen, Clock, ChevronRight, User, ShieldCheck } from 'lucide-react';
import { EditorialArticle } from '@/lib/editorial-repository';

interface HomeEditorialFeedTabProps {
  articles: EditorialArticle[];
}

const CATEGORIES = [
  'All Dossiers',
  'Premier League',
  'Champions League',
  'LaLiga',
  'Serie A',
  'Bundesliga',
  'Tactical Science',
];

export default function HomeEditorialFeedTab({ articles }: HomeEditorialFeedTabProps) {
  const [selectedCategory, setSelectedCategory] = useState('All Dossiers');

  const filteredArticles = useMemo(() => {
    if (selectedCategory === 'All Dossiers') return articles;
    return articles.filter(
      (a) =>
        a.category.toLowerCase().includes(selectedCategory.toLowerCase()) ||
        a.relatedLeague?.toLowerCase().includes(selectedCategory.toLowerCase()) ||
        a.tags.some((t) => t.toLowerCase().includes(selectedCategory.toLowerCase())),
    );
  }, [articles, selectedCategory]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Category Filter Chips */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none font-tech">
        {CATEGORIES.map((cat) => {
          const isActive = selectedCategory === cat;
          return (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider whitespace-nowrap transition-all cursor-pointer min-h-[38px] ${
                isActive
                  ? 'bg-[#DFFF00] text-[#0A0A0C] shadow-[0_0_12px_rgba(223,255,0,0.3)]'
                  : 'bg-white/5 text-white/70 hover:text-white hover:bg-white/10 border border-white/10'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Grid of Long-Form Tactical Articles */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredArticles.map((article) => (
          <article
            key={article.slug}
            className="p-5 rounded-3xl bg-[#121316] border border-white/10 hover:border-[#DFFF00]/40 transition-all hover:-translate-y-1 shadow-xl flex flex-col justify-between group space-y-4"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between text-[11px] font-tech font-bold">
                <span className="px-2.5 py-0.5 rounded-full bg-[#DFFF00]/15 text-[#DFFF00] border border-[#DFFF00]/30 uppercase tracking-wider">
                  {article.category}
                </span>
                <span className="text-[#A1A1AA] flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {article.readTime}
                </span>
              </div>

              <h3 className="text-base font-extrabold text-white leading-snug group-hover:text-[#DFFF00] transition-colors line-clamp-2">
                <Link href={`/articles/${article.slug}`}>{article.title}</Link>
              </h3>

              <p className="text-xs text-[#A1A1AA] leading-relaxed line-clamp-3 font-tech">
                {article.excerpt}
              </p>
            </div>

            <div className="pt-3 border-t border-white/10 flex items-center justify-between text-[11px] font-tech text-[#A1A1AA]">
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded-full bg-[#DFFF00]/20 text-[#DFFF00] flex items-center justify-center font-bold text-[9px]">
                  DA
                </div>
                <span>{article.author.name}</span>
              </div>

              <Link
                href={`/articles/${article.slug}`}
                className="font-bold text-[#DFFF00] hover:underline inline-flex items-center gap-0.5"
              >
                <span>Read dossier</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
