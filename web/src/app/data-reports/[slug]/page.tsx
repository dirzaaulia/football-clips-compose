import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Calendar, CheckCircle, ChevronRight, Database } from 'lucide-react';
import { getAllDataReports, getDataReportBySlug, type DataReport, type DataReportSection, type DataReportTable } from '@/lib/data-reports';
import { HorizontalBarChart, StackedSplitBarChart } from '@/components/data-reports/DataReportCharts';
import { SITE_URL } from '@/lib/site-config';

interface DataReportPageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return getAllDataReports().map((r) => ({ slug: r.slug }));
}

export async function generateMetadata({ params }: DataReportPageProps): Promise<Metadata> {
  const { slug } = await params;
  const report = getDataReportBySlug(slug);
  if (!report) return { title: 'Data Report Not Found | Football Highlights & Clips' };
  const canonical = `${SITE_URL}/data-reports/${report.slug}`;
  return {
    title: `${report.title} | Football Highlights & Clips`,
    description: report.excerpt,
    alternates: { canonical },
    openGraph: {
      title: report.title,
      description: report.excerpt,
      url: canonical,
      type: 'article',
      images: [{ url: `${SITE_URL}/editorial/covers/${report.slug}.svg`, width: 1200, height: 630, alt: report.title }],
    },
  };
}

function ReportHeader({ report }: { report: DataReport }) {
  return (
    <header className="space-y-4 border-b border-white/10 pb-6">
      <div className="flex flex-wrap items-center gap-2 text-xs font-tech">
        <span className="px-3 py-1 rounded-full bg-[#DFFF00]/15 text-[#DFFF00] border border-[#DFFF00]/30 font-bold uppercase">{report.category}</span>
        <span className="text-[#94A3B8] inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />{report.seasonLabel} • {report.periodLabel}</span>
      </div>
      <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight leading-tight">{report.title}</h1>
      <p className="text-sm sm:text-base text-[#A1A1AA] leading-relaxed">{report.subtitle}</p>
      <figure className="rounded-2xl overflow-hidden border border-white/10 bg-[#0B0C10]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/editorial/covers/${report.slug}.svg`} alt={report.title} width={1200} height={630} className="w-full h-auto object-cover" />
      </figure>
    </header>
  );
}

function ReportTable({ table }: { table: DataReportTable }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#121316]">
      <table className="w-full text-left border-collapse text-xs sm:text-sm font-tech">
        <caption className="text-left px-4 pt-3 pb-2 text-xs text-[#A1A1AA]">{table.caption}</caption>
        <thead>
          <tr className="border-y border-white/10 bg-white/5 text-[#DFFF00] uppercase tracking-wider">
            {table.columns.map((col) => <th key={col} className="py-2.5 px-4 font-bold whitespace-nowrap">{col}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5 text-[#E3E2E6]">
          {table.rows.map((row, idx) => (
            <tr key={idx} className="hover:bg-white/[0.03]">
              {row.map((cell, cIdx) => <td key={cIdx} className="py-2.5 px-4 whitespace-nowrap">{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ReportSectionBlock({ sec }: { sec: DataReportSection }) {
  return (
    <section className="space-y-4">
      <h2 className="font-scoreboard text-xl sm:text-2xl uppercase tracking-wider text-white border-b border-[#DFFF00]/30 pb-2">{sec.heading}</h2>
      {sec.paragraphs.map((p) => <p key={p.slice(0, 32)} className="text-sm sm:text-base text-[#CBD5E1] leading-relaxed">{p}</p>)}
      {sec.chart?.type === 'bars' && (
        <HorizontalBarChart title={sec.chart.title} unit={sec.chart.unit} max={sec.chart.max} color={sec.chart.color} items={sec.chart.items} />
      )}
      {sec.chart?.type === 'split' && <StackedSplitBarChart title={sec.chart.title} items={sec.chart.items} />}
      {sec.table && <ReportTable table={sec.table} />}
    </section>
  );
}

function ReportFooterNav({ others }: { others: DataReport[] }) {
  return (
    <div className="pt-4 border-t border-white/10 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/data-reports" className="inline-flex items-center gap-2 text-xs font-bold text-[#7098F8] hover:text-white">
          <ArrowLeft className="w-4 h-4" />All Data Reports
        </Link>
        <Link href="/articles" className="text-xs font-bold text-[#DFFF00] hover:underline">Browse Match Reports &rarr;</Link>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {others.map((o) => (
          <Link key={o.slug} href={`/data-reports/${o.slug}`} className="p-4 rounded-2xl bg-[#121316] border border-white/10 hover:border-[#DFFF00]/40 space-y-1.5">
            <span className="text-xs font-tech font-bold text-[#DFFF00] uppercase">{o.periodLabel}</span>
            <h3 className="text-sm font-bold text-white leading-snug">{o.title}</h3>
          </Link>
        ))}
      </div>
    </div>
  );
}

export default async function DataReportDetailPage({ params }: DataReportPageProps) {
  const { slug } = await params;
  const report = getDataReportBySlug(slug);
  if (!report) notFound();
  const others = getAllDataReports().filter((r) => r.slug !== report.slug).slice(0, 3);
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'Article', headline: report.title, description: report.excerpt,
    datePublished: report.publishedAt, dateModified: report.updatedAt,
    author: { '@type': 'Person', name: 'Dirza Aulia', url: `${SITE_URL}/author/dirza-aulia` },
    publisher: { '@type': 'Organization', name: 'Football Highlights & Clips', url: SITE_URL },
  };
  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <nav className="flex items-center gap-2 text-xs text-[#94A3B8]">
        <Link href="/" className="hover:text-white">Home</Link><ChevronRight className="w-3.5 h-3.5 text-[#475569]" />
        <Link href="/data-reports" className="hover:text-white">Data Reports</Link><ChevronRight className="w-3.5 h-3.5 text-[#475569]" />
        <span className="text-[#DFFF00] font-semibold truncate">{report.periodLabel}</span>
      </nav>
      <ReportHeader report={report} />
      <section className="p-5 sm:p-6 rounded-2xl bg-[#121316] border border-white/10 space-y-3">
        <h2 className="text-sm font-black text-white uppercase tracking-wider">Key Findings</h2>
        <ul className="space-y-2 text-xs sm:text-sm text-[#CBD5E1]">
          {report.keyFindings.map((item) => (
            <li key={item} className="flex items-start gap-2.5"><CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /><span>{item}</span></li>
          ))}
        </ul>
      </section>
      {report.sections.map((sec) => <ReportSectionBlock key={sec.heading} sec={sec} />)}
      <section className="rounded-2xl bg-[#121316] border border-white/10 p-5 flex items-start gap-3 text-xs sm:text-sm text-[#A1A1AA]">
        <Database className="w-4 h-4 text-[#38BDF8] shrink-0 mt-1" />
        <div><span className="font-bold text-white block mb-1">Data Methodology</span><p className="leading-relaxed">{report.methodology}</p></div>
      </section>
      <ReportFooterNav others={others} />
    </article>
  );
}
