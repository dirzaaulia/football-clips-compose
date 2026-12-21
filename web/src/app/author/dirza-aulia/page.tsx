import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import {
  User,
  BookOpen,
  Clock,
  ArrowRight,
  Mail,
  Globe,
  Code,
  ChevronRight,
  FileCheck,
} from 'lucide-react';
import { getPublishedArticles } from '@/lib/editorial-repository';
import { SITE_URL } from '@/lib/site-config';

export const metadata: Metadata = {
  title: 'Dirza Aulia - Founder & Football Fan | Football Highlights & Clips',
  description:
    'About Dirza Aulia, the independent developer and football supporter behind Football Highlights & Clips (dirzaaulia.com).',
  alternates: {
    canonical: `${SITE_URL}/author/dirza-aulia`,
  },
  openGraph: {
    title: 'Dirza Aulia - Founder & Football Fan',
    description:
      'Independent developer and football fan sharing match reports, fixtures, league tables, and official highlights.',
    url: `${SITE_URL}/author/dirza-aulia`,
    type: 'profile',
  },
};

export default async function AuthorProfilePage() {
  const articles = await getPublishedArticles();
  const siteUrl = SITE_URL;

  const profileSchema = {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    mainEntity: {
      '@type': 'Person',
      name: 'Dirza Aulia',
      jobTitle: 'Founder & Developer',
      worksFor: {
        '@type': 'Organization',
        name: 'Football Highlights & Clips',
        url: siteUrl,
      },
      url: `${siteUrl}/author/dirza-aulia`,
      sameAs: [
        'https://github.com/dirzaaulia',
        'https://x.com/dirzaaulia',
        'https://dirzaaulia.com',
      ],
      description:
        'Independent software developer and football supporter based in Indonesia building Football Highlights & Clips.',
    },
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 select-none">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(profileSchema) }}
      />

      <nav className="flex items-center gap-2 text-xs text-[#94A3B8]">
        <Link href="/" className="hover:text-white transition-colors">Home</Link>
        <ChevronRight className="w-3.5 h-3.5 text-[#475569]" />
        <Link href="/articles" className="hover:text-white transition-colors">Match Reports</Link>
        <ChevronRight className="w-3.5 h-3.5 text-[#475569]" />
        <span className="text-[#DFFF00] font-semibold">Dirza Aulia</span>
      </nav>

      <header className="rounded-3xl bg-[#121316] border border-white/10 p-6 sm:p-8 shadow-2xl relative overflow-hidden space-y-6">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 text-center sm:text-left">
          <div className="w-24 h-24 rounded-2xl bg-gradient-to-tr from-[#1E3A8A] to-[#38BDF8] border-2 border-[#DFFF00]/50 flex items-center justify-center font-scoreboard text-3xl font-black text-white shadow-lg shrink-0">
            DA
          </div>
          <div className="space-y-2 flex-1">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <h1 className="font-scoreboard text-2xl sm:text-3xl text-white tracking-wide uppercase">
                Dirza Aulia
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/10 text-white/90 font-tech text-xs font-bold border border-white/15">
                <User className="w-3.5 h-3.5 text-[#DFFF00]" />
                Independent Publisher
              </span>
            </div>
            <p className="text-xs sm:text-sm font-tech text-[#DFFF00] font-bold uppercase tracking-wider">
              Founder &amp; Football Fan
            </p>
            <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed font-tech max-w-2xl">
              I am an independent software developer and lifelong football fan based in Indonesia. I built Football Highlights &amp; Clips to have one clean, clutter-free place to check scores, watch official club and league highlights, and read straightforward post-match recaps based on real match facts.
            </p>
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 pt-2 text-xs font-tech text-white/70">
              <a
                href="https://github.com/dirzaaulia"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 hover:border-[#DFFF00]/40 transition-colors"
              >
                <Code className="w-3.5 h-3.5 text-[#DFFF00]" />
                <span>GitHub</span>
              </a>
              <a
                href="https://x.com/dirzaaulia"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 hover:border-[#DFFF00]/40 transition-colors"
              >
                <Globe className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>X / Twitter</span>
              </a>
              <a
                href="mailto:hello@dirzaaulia.com"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 hover:border-[#DFFF00]/40 transition-colors"
              >
                <Mail className="w-3.5 h-3.5 text-emerald-400" />
                <span>hello@dirzaaulia.com</span>
              </a>
              <Link
                href="/editorial-standards"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#DFFF00]/10 text-[#DFFF00] border border-[#DFFF00]/30 hover:bg-[#DFFF00]/20 transition-colors font-bold"
              >
                <FileCheck className="w-3.5 h-3.5" />
                <span>How We Write</span>
              </Link>
            </div>
          </div>
        </div>
      </header>

      <section className="space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#DFFF00]" />
            <h2 className="font-scoreboard text-2xl text-white uppercase tracking-wider">
              Published Match Reports ({articles.length})
            </h2>
          </div>
          <span className="text-xs text-[#DFFF00] font-tech uppercase tracking-wider font-bold">
            Archive
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {articles.map((art) => (
            <Link
              key={art.slug}
              href={`/articles/${art.slug}`}
              className="p-5 rounded-2xl bg-[#121316] border border-white/10 hover:border-[#DFFF00]/40 transition-all flex flex-col justify-between space-y-3 group shadow-sm hover:-translate-y-0.5"
            >
              <div>
                <div className="flex items-center justify-between text-xs font-bold text-[#DFFF00] mb-2 font-tech">
                  <span className="px-2 py-0.5 rounded-full bg-[#DFFF00]/10 border border-[#DFFF00]/20 text-xs uppercase">
                    {art.category}
                  </span>
                  <span className="text-[#A1A1AA] flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {art.readTime}
                  </span>
                </div>
                <h3 className="text-sm font-extrabold text-white group-hover:text-[#DFFF00] transition-colors leading-snug line-clamp-2">
                  {art.title}
                </h3>
                <p className="text-xs text-[#A1A1AA] line-clamp-2 mt-1.5 leading-relaxed font-tech">
                  {art.excerpt}
                </p>
              </div>
              <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs text-[#A1A1AA] font-tech">
                <span>{new Date(art.publishedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                <span className="font-bold text-[#DFFF00] group-hover:translate-x-1 transition-transform inline-flex items-center gap-1">
                  Read Report <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
