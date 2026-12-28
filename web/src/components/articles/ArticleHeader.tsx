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
  const showDisclosure =
    article.source === 'automated_match_report' ||
    article.source === 'ai_tactical_lab' ||
    article.slug.startsWith('match-report-');
  return (
    <>
      <ArticleBreadcrumb category={article.category} />
      <header className="space-y-4 pb-6 border-b border-[#334155]/60 mb-8">
        <ArticleMetaBadges article={article} formattedDate={formattedDate} />
        <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight leading-tight">{article.title}</h1>
        <p className="text-sm sm:text-base text-[#94A3B8] leading-relaxed">{article.subtitle}</p>
        <ArticleAuthorRow authorName={article.author.name} />
        {showDisclosure && (
          <p className="text-xs text-[#94A3B8] bg-[#121316] border border-white/10 rounded-xl px-3.5 py-2 leading-relaxed">
            Compiled from verified ESPN match data and live commentary with automated drafting assistance, then reviewed for accuracy.
          </p>
        )}
      </header>
      <div className="mb-8">
        <ArticleTacticalBanner slug={article.slug} category={article.category} relatedLeague={article.relatedLeague} title={article.title} heroImage={article.heroImage} />
      </div>
    </>
  );
}

function ArticleBreadcrumb({ category }: { category: string }) {
  return (
    <nav className="flex items-center gap-2 text-xs text-[#94A3B8] mb-6">
      <Link href="/" className="hover:text-white transition-colors">Home</Link>
      <ChevronRight className="w-3.5 h-3.5 text-[#475569]" />
      <Link href="/articles" className="hover:text-white transition-colors">Articles</Link>
      <ChevronRight className="w-3.5 h-3.5 text-[#475569]" />
      <span className="text-[#4FC3F7] font-semibold truncate max-w-[200px] sm:max-w-none">{category}</span>
    </nav>
  );
}

function ArticleMetaBadges({ article, formattedDate }: ArticleHeaderProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#1E3A8A]/50 text-[#4FC3F7] border border-[#7098F8]/40">
        <Sparkles className="w-3.5 h-3.5" />{article.category}
      </span>
      <span className="text-xs text-[#94A3B8] flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{article.readTime}</span>
      <span className="text-xs text-[#94A3B8] flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />{formattedDate}</span>
    </div>
  );
}

function ArticleAuthorRow({ authorName }: { authorName: string }) {
  return (
    <div className="flex items-center justify-between pt-4">
      <Link href="/author/dirza-aulia" className="flex items-center gap-3 group">
        <div className="w-10 h-10 rounded-full bg-[#1E3A8A] border border-[#7098F8]/50 flex items-center justify-center font-bold text-white text-sm group-hover:border-[#DFFF00] transition-colors">DA</div>
        <div>
          <div className="text-sm font-bold text-white flex items-center gap-1.5 group-hover:text-[#DFFF00] transition-colors">{authorName}</div>
          <div className="text-xs text-[#94A3B8]">Founder &amp; Football Fan</div>
        </div>
      </Link>
      <Link href="/editorial-standards" className="text-xs text-[#7098F8] hover:underline hidden sm:inline-block font-semibold">How We Write</Link>
    </div>
  );
}
