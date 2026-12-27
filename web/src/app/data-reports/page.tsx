import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { BarChart3, ArrowRight, Database, Calendar } from 'lucide-react';
import { getDataReportsSnapshot, type DataReport } from '@/lib/data-reports';

export const metadata: Metadata = {
  title: 'Original Football Data Reports | Football Highlights & Clips',
  description:
    'Deterministic football data reports computed directly from our full 2025/26 archive and completed 2026/27 months—scoring trends, club attacks vs defenses, and highlight availability.',
  alternates: { canonical: '/data-reports' },
};

function DataReportCard({ rep }: { rep: DataReport }) {
  return (
    <Link
      href={`/data-reports/${rep.slug}`}
      className="group bg-[#121316] hover:bg-[#1A1C22] border border-white/10 hover:border-[#DFFF00]/40 rounded-2xl overflow-hidden transition-all flex flex-col justify-between shadow-lg"
    >
      <div>
        <div className="w-full aspect-[1200/630] bg-[#0B0C10] border-b border-white/10 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/editorial/covers/${rep.slug}.svg`} alt={rep.title} width={1200} height={630} loading="lazy" className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300" />
        </div>
        <div className="p-5 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-tech font-bold">
            <span className="text-[#DFFF00] uppercase tracking-wider">{rep.category}</span>
            <span className="text-[#A1A1AA] inline-flex items-center gap-1"><Calendar className="w-3 h-3" />{rep.periodLabel}</span>
          </div>
          <h2 className="font-tech text-base font-bold text-white group-hover:text-[#DFFF00] transition-colors leading-snug">{rep.title}</h2>
          <p className="text-xs text-[#A1A1AA] leading-relaxed line-clamp-3">{rep.excerpt}</p>
        </div>
      </div>
      <div className="px-5 py-3.5 border-t border-white/5 flex items-center justify-between text-xs font-tech">
        <span className="text-white/75 font-semibold">{rep.heroMetric} {rep.heroMetricLabel}</span>
        <span className="text-[#DFFF00] font-bold inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform">Read report <ArrowRight className="w-3.5 h-3.5" /></span>
      </div>
    </Link>
  );
}

function DataReportsHero({ updatedLabel }: { updatedLabel: string }) {
  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#121316] via-[#1A1C22] to-[#121316] border border-white/10 p-6 sm:p-8 shadow-2xl space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-tech font-bold uppercase tracking-wider bg-[#DFFF00]/15 text-[#DFFF00] border border-[#DFFF00]/30">
          <BarChart3 className="w-3.5 h-3.5" />Original Research
        </span>
        <span className="text-xs text-white/65 font-tech">Updated {updatedLabel}</span>
      </div>
      <h1 className="font-scoreboard text-2xl sm:text-4xl uppercase text-white tracking-wider">Football Data Reports</h1>
      <p className="text-xs sm:text-sm text-[#A1A1AA] max-w-3xl leading-relaxed font-tech">
        Straightforward reports built directly from completed match results and public highlight availability records stored in our database. Full 2025/26 season benchmarks sit alongside monthly 2026/27 reviews published only after each calendar month closes.
      </p>
    </section>
  );
}

export default function DataReportsPage() {
  const { reports, generatedAt } = getDataReportsSnapshot();
  const updatedLabel = new Date(generatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return (
    <div className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 2xl:px-10 py-6 space-y-8">
      <DataReportsHero updatedLabel={updatedLabel} />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {reports.map((rep) => <DataReportCard key={rep.slug} rep={rep} />)}
      </div>
      <section className="rounded-2xl bg-[#121316] border border-white/10 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-start gap-4 text-xs sm:text-sm text-[#A1A1AA]">
        <Database className="w-5 h-5 text-[#38BDF8] shrink-0 mt-0.5" />
        <div className="space-y-1.5">
          <h2 className="text-white font-bold">How These Reports Are Compiled</h2>
          <p className="leading-relaxed">
            Every number on this page is calculated automatically from completed full-time match results and public YouTube regional availability data in our match archive. Incomplete calendar months are excluded until the month ends so comparisons remain fair and reproducible.
          </p>
        </div>
      </section>
    </div>
  );
}
