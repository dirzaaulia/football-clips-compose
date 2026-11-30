import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, BookOpen, CheckCircle, ChevronRight } from 'lucide-react';
import AdSenseBanner from '@/components/ads/AdSenseBanner';
import ArticleHeader from '@/components/articles/ArticleHeader';
import ArticleProseBody from '@/components/articles/ArticleProseBody';
import RelatedArticlesGrid from '@/components/articles/RelatedArticlesGrid';
import { getArticleBySlug, getPublishedArticles, getRelatedArticles } from '@/lib/editorial-repository';

interface ArticlePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const articles = await getPublishedArticles();
  return articles.map((article) => ({
    slug: article.slug,
  }));
}

export async function generateMetadata({ params }: ArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);

  if (!article) {
    return {
      title: 'Article Not Found | Football Highlights & Clips',
      description: 'The requested tactical article could not be located.',
    };
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://dirzaaulia.com';
  const canonicalUrl = `${siteUrl}/articles/${article.slug}`;

  return {
    title: `${article.title} | Football Highlights & Clips Editorial`,
    description: article.excerpt,
    keywords: article.tags,
    authors: [{ name: article.author.name }],
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: article.title,
      description: article.excerpt,
      url: canonicalUrl,
      siteName: 'Football Highlights & Clips',
      type: 'article',
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt,
      authors: [article.author.name],
      tags: article.tags,
      images: [
        {
          url: article.heroImage,
          width: 1200,
          height: 630,
          alt: article.title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: article.title,
      description: article.excerpt,
      images: [article.heroImage],
      creator: '@dirzaaulia',
    },
  };
}

export default async function ArticleDetailPage({ params }: ArticlePageProps) {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);

  if (!article) {
    notFound();
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://dirzaaulia.com';
  const articleUrl = `${siteUrl}/articles/${article.slug}`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': articleUrl,
    },
    headline: article.title,
    description: article.excerpt,
    image: [article.heroImage],
    datePublished: article.publishedAt,
    dateModified: article.updatedAt,
    author: {
      '@type': 'Person',
      name: article.author.name,
      jobTitle: article.author.role,
      url: `${siteUrl}/author/dirza-aulia`,
    },
    publisher: {
      '@type': 'Organization',
      name: 'Football Highlights & Clips',
      logo: {
        '@type': 'ImageObject',
        url: `${siteUrl}/favicon.png`,
      },
    },
    articleSection: article.category,
    keywords: article.tags.join(', '),
  };

  const relatedArticles = await getRelatedArticles(article.slug, article.category, 3);
  const formattedDate = new Date(article.publishedAt).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      {/* Schema.org Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <ArticleHeader article={article} formattedDate={formattedDate} />

      {/* AdSense Top Banner */}
      <div className="my-6">
        <AdSenseBanner slotId="5616816386" format="horizontal" />
      </div>

      {/* Key Takeaways Callout Box */}
      <div className="my-8 p-5 sm:p-6 rounded-2xl bg-[#181C20] border border-[#334155] shadow-xl">
        <div className="flex items-center gap-2 mb-3">
          <BookOpen className="w-4 h-4 text-[#7098F8]" />
          <h2 className="text-sm font-black text-white uppercase tracking-wider">
            Executive Tactical Takeaways
          </h2>
        </div>
        <ul className="space-y-2 text-xs sm:text-sm text-[#94A3B8]">
          {article.keyTacticalTakeaways.map((takeaway, idx) => (
            <li key={idx} className="flex items-start gap-2.5">
              <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{takeaway}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Analytical Reading Framework Outline */}
      <div className="my-6 p-4 rounded-xl bg-white/[0.02] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-tech text-[#A1A1AA]">
        <div className="flex items-center gap-2 text-white font-bold uppercase tracking-wider text-[11px]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#DFFF00]" />
          <span>Analytical Reading Structure:</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
          <span>1. Positional Geometry</span>
          <span>•</span>
          <span>2. Rest-Defense Traps</span>
          <span>•</span>
          <span>3. Spatial Overloads</span>
          <span>•</span>
          <span>4. Empirical Takeaways</span>
        </div>
      </div>

      {/* Main Prose Content */}
      <ArticleProseBody content={article.content} />

      {/* Tags */}
      <div className="mt-10 pt-6 border-t border-[#334155]/60">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-[#94A3B8]">Tags:</span>
          {article.tags.map((tag) => (
            <span
              key={tag}
              className="text-xs px-2.5 py-1 rounded-lg bg-[#1E293B] text-[#94A3B8] border border-[#334155]"
            >
              #{tag}
            </span>
          ))}
        </div>
      </div>

      {/* AdSense Bottom Banner */}
      <div className="my-8">
        <AdSenseBanner slotId="5616816386" format="horizontal" />
      </div>

      {/* Author Bio Card */}
      <div className="my-8 p-6 rounded-2xl bg-[#181C20] border border-[#334155]/80 flex flex-col sm:flex-row items-center sm:items-start gap-4 text-center sm:text-left">
        <Link href="/author/dirza-aulia" className="w-14 h-14 rounded-full bg-[#1E3A8A] border-2 border-[#7098F8] hover:border-[#DFFF00] transition-colors flex items-center justify-center font-bold text-white text-lg shrink-0">
          DA
        </Link>
        <div className="space-y-1">
          <Link href="/author/dirza-aulia" className="text-sm font-bold text-white hover:text-[#DFFF00] transition-colors inline-block">
            {article.author.name}
          </Link>
          <div className="text-xs text-[#4FC3F7]">{article.author.role}</div>
          <p className="text-xs text-[#94A3B8] leading-relaxed pt-1">
            {article.author.bio} Football Highlights & Clips maintains rigorous original reporting standards, utilizing Opta-aligned data feeds and verified video highlight integrations.
          </p>
          <div className="pt-2">
            <Link
              href="/author/dirza-aulia"
              className="text-xs font-bold text-[#DFFF00] hover:underline inline-flex items-center gap-1 font-tech"
            >
              View Author Profile &amp; Published Dossiers &rarr;
            </Link>
          </div>
        </div>
      </div>

      <RelatedArticlesGrid articles={relatedArticles} />

      {/* Navigation Footer */}
      <div className="mt-8 flex justify-between items-center">
        <Link
          href="/articles"
          className="inline-flex items-center gap-2 text-xs font-bold text-[#7098F8] hover:text-[#93C5FD] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Intelligence Hub
        </Link>
        <Link
          href="/fixtures"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1E3A8A] hover:bg-[#2563EB] text-white text-xs font-bold transition-all shadow-md"
        >
          Explore Live Matches &amp; Fixtures
        </Link>
      </div>
    </article>
  );
}
