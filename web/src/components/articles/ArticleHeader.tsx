import React from 'react';
import Link from 'next/link';
import { ChevronRight, Sparkles, Clock, Calendar } from 'lucide-react';
import { EditorialArticle } from '@/lib/editorial-repository';
import ArticleTacticalBanner from './ArticleTacticalBanner';

interface ArticleHeaderProps {
  article: EditorialArticle;
  formattedDate: string;
}

export default function ArticleHeader({ article, formattedDate }: ArticleHeaderProps) {
  return (
    <>
      <nav className="flex items-center gap-2 text-xs text-[#94A3B8] mb-6">
        <Link href="/" className="hover:text-white transition-colors">Home</Link>
        <ChevronRight className="w-3.5 h-3.5 text-[#475569]" />
        <Link href="/articles" className="hover:text-white transition-colors">Match Reports &amp; Analysis</Link>
        <ChevronRight className="w-3.5 h-3.5 text-[#475569]" />
        <span className="text-[#4FC3F7] font-semibold truncate max-w-[200px] sm:max-w-none">
          {article.category}
        </span>
      </nav>

      <header className="space-y-4 pb-6 border-b border-[#334155]/60 mb-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#1E3A8A]/50 text-[#4FC3F7] border border-[#7098F8]/40">
            <Sparkles className="w-3.5 h-3.5" />
            {article.category}
          </span>
          <span className="text-xs text-[#94A3B8] flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            {article.readTime}
          </span>
          <span className="text-xs text-[#94A3B8] flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" />
            {formattedDate}
          </span>
        </div>

        <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight leading-tight">
          {article.title}
        </h1>

        <p className="text-sm sm:text-base text-[#94A3B8] leading-relaxed">
          {article.subtitle}
        </p>

        <div className="flex items-center justify-between pt-4">
          <Link href="/author/dirza-aulia" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-full bg-[#1E3A8A] border border-[#7098F8]/50 flex items-center justify-center font-bold text-white text-sm group-hover:border-[#DFFF00] transition-colors">
              DA
            </div>
            <div>
              <div className="text-sm font-bold text-white flex items-center gap-1.5 group-hover:text-[#DFFF00] transition-colors">
                {article.author.name}
                <span className="text-xs px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold border border-emerald-500/30">
                  Verified Editor
                </span>
              </div>
              <div className="text-xs text-[#94A3B8]">{article.author.role}</div>
            </div>
          </Link>

          <Link
            href="/editorial-standards"
            className="text-xs text-[#7098F8] hover:underline hidden sm:inline-block font-semibold"
          >
            Editorial Policy &amp; Standards
          </Link>
        </div>
      </header>

      <div className="mb-8">
        <ArticleTacticalBanner
          slug={article.slug}
          category={article.category}
          relatedLeague={article.relatedLeague}
          title={article.title}
          heroImage={article.heroImage}
        />
      </div>
    </>
  );
}
