import React from 'react';
import Link from 'next/link';
import { BarChart3, ChevronRight } from 'lucide-react';
import { getAllDataReports, type DataReport } from '@/lib/data-reports';

function DataReportStripCard({ rep }: { rep: DataReport }) {
  return (
    <Link
      href={`/data-reports/${rep.slug}`}
      className="p-5 rounded-2xl bg-[#121316] border border-white/10 hover:border-[#DFFF00]/40 transition-all flex flex-col justify-between gap-3"
    >
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs font-tech font-bold">
          <span className="text-[#DFFF00] uppercase">{rep.category}</span>
          <span className="text-[#A1A1AA]">{rep.periodLabel}</span>
        </div>
        <h3 className="text-sm font-bold text-white leading-snug">{rep.title}</h3>
        <p className="text-xs text-[#A1A1AA] line-clamp-2 leading-relaxed">{rep.excerpt}</p>
      </div>
      <div className="flex items-center justify-between pt-2 border-t border-white/5 text-xs font-tech">
        <span className="text-white font-bold">{rep.heroMetric} <span className="text-[#A1A1AA] font-normal">{rep.heroMetricLabel}</span></span>
        <ChevronRight className="w-3.5 h-3.5 text-[#DFFF00]" />
      </div>
    </Link>
  );
}

export default function HomeDataReportsStrip() {
  const all = getAllDataReports();
  const reports = all.slice(0, 3);
  if (reports.length === 0) return null;

  return (
    <section className="max-w-[1600px] w-full mx-auto px-3.5 sm:px-6 lg:px-8 2xl:px-10 py-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-[#DFFF00]" />
          <h2 className="font-scoreboard text-xl sm:text-2xl text-white uppercase tracking-wider">Original Data Reports</h2>
        </div>
        <Link href="/data-reports" className="text-xs font-tech font-bold text-[#DFFF00] underline underline-offset-2 hover:text-white inline-flex items-center gap-1">
          <span>All {all.length} Reports</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {reports.map((rep) => <DataReportStripCard key={rep.slug} rep={rep} />)}
      </div>
    </section>
  );
}
