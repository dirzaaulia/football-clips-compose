import { getPublishedArticles, type EditorialArticle } from './editorial-repository';
import { getAllDataReports, getDataReportBySlug, type DataReport } from './data-reports';

export type UnifiedFilterGroup = 'All' | 'Match Reports' | 'Stats & Reviews' | 'Head-to-Head' | 'Guides';

export interface UnifiedArticleItem {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  filterGroup: Exclude<UnifiedFilterGroup, 'All'>;
  publishedAt: string;
  updatedAt: string;
  readTime: string;
  authorName: string;
  relatedLeague: string;
  heroImage: string;
  kind: 'editorial' | 'data';
}

function classifyEditorial(art: EditorialArticle): Exclude<UnifiedFilterGroup, 'All'> {
  if (art.category.toLowerCase().includes('match report') || art.slug.startsWith('match-report-')) {
    return 'Match Reports';
  }
  return 'Guides';
}

function classifyDataReport(rep: DataReport): Exclude<UnifiedFilterGroup, 'All'> {
  return rep.category === 'Head-to-Head' ? 'Head-to-Head' : 'Stats & Reviews';
}

function mapEditorial(art: EditorialArticle): UnifiedArticleItem {
  return {
    slug: art.slug,
    title: art.title,
    excerpt: art.excerpt,
    category: art.category,
    filterGroup: classifyEditorial(art),
    publishedAt: art.publishedAt,
    updatedAt: art.updatedAt,
    readTime: art.readTime,
    authorName: art.author.name,
    relatedLeague: art.relatedLeague,
    heroImage: art.heroImage,
    kind: 'editorial',
  };
}

function mapDataReport(rep: DataReport): UnifiedArticleItem {
  return {
    slug: rep.slug,
    title: rep.title,
    excerpt: rep.excerpt,
    category: rep.category === 'Head-to-Head' ? 'Head-to-Head' : rep.category,
    filterGroup: classifyDataReport(rep),
    publishedAt: rep.publishedAt,
    updatedAt: rep.updatedAt,
    readTime: rep.readTime,
    authorName: 'Dirza Aulia',
    relatedLeague: rep.seasonLabel,
    heroImage: `/editorial/covers/${rep.slug}.svg`,
    kind: 'data',
  };
}

export async function getUnifiedArticles(): Promise<UnifiedArticleItem[]> {
  const editorial = await getPublishedArticles().catch(() => []);
  const dataItems = getAllDataReports().map(mapDataReport);
  const editorialItems = editorial.map(mapEditorial);
  return [...editorialItems, ...dataItems].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
  );
}

/** Picks a balanced mix of Match Reports, Stats & Reviews, and Head-to-Head for the homepage strip. */
export function pickHomepageMix(items: UnifiedArticleItem[], limit = 10): UnifiedArticleItem[] {
  const matchReports = items.filter((i) => i.filterGroup === 'Match Reports');
  const stats = items.filter((i) => i.filterGroup === 'Stats & Reviews');
  const h2h = items.filter((i) => i.filterGroup === 'Head-to-Head');
  const guides = items.filter((i) => i.filterGroup === 'Guides');
  const picked: UnifiedArticleItem[] = [];
  const buckets = [matchReports, stats, h2h, matchReports, stats, h2h, matchReports, stats, guides, matchReports];
  const used = new Set<string>();
  for (const bucket of buckets) {
    const next = bucket.find((x) => !used.has(x.slug));
    if (next) {
      used.add(next.slug);
      picked.push(next);
    }
    if (picked.length >= limit) break;
  }
  for (const item of items) {
    if (picked.length >= limit) break;
    if (!used.has(item.slug)) {
      used.add(item.slug);
      picked.push(item);
    }
  }
  return picked;
}

export function getDataArticleBySlug(slug: string): DataReport | null {
  return getDataReportBySlug(slug);
}
