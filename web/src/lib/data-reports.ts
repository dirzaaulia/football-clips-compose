import snapshot from '@/data/data-reports-snapshot.json';

export interface DataReportBarItem {
  label: string;
  value: number;
  displayValue: string;
  secondary?: string;
}

export interface DataReportSplitItem {
  label: string;
  segments: Array<{ label: string; value: number; color: string }>;
}

export interface DataReportTable {
  caption: string;
  columns: string[];
  rows: string[][];
}

export interface DataReportSection {
  heading: string;
  paragraphs: string[];
  chart?:
    | { type: 'bars'; title: string; unit: string; max?: number; color?: string; items: DataReportBarItem[] }
    | { type: 'split'; title: string; items: DataReportSplitItem[] };
  table?: DataReportTable;
}

export interface DataReport {
  slug: string;
  title: string;
  subtitle: string;
  category: string;
  seasonLabel: string;
  periodLabel: string;
  excerpt: string;
  heroMetric: string;
  heroMetricLabel: string;
  heroBars: number[];
  readTime: string;
  publishedAt: string;
  updatedAt: string;
  methodology: string;
  keyFindings: string[];
  sections: DataReportSection[];
}

export interface DataReportsSnapshot {
  generatedAt: string;
  sourceLabel: string;
  reports: DataReport[];
}

export function getDataReportsSnapshot(): DataReportsSnapshot {
  return snapshot as unknown as DataReportsSnapshot;
}

export function getAllDataReports(): DataReport[] {
  return getDataReportsSnapshot().reports;
}

export function getDataReportBySlug(slug: string): DataReport | null {
  return getAllDataReports().find((r) => r.slug === slug) ?? null;
}
