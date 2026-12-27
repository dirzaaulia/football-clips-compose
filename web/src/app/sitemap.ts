import { MetadataRoute } from 'next';
import { database, MatchRecord } from '@/lib/database';
import { getPublishedArticles } from '@/lib/editorial-repository';
import { getAllDataReports } from '@/lib/data-reports';
import { isSubstantiveMatchContent } from '@/lib/match-analysis';
import { SITE_URL } from '@/lib/site-config';

export const dynamic = 'force-static';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = SITE_URL;

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      lastModified: new Date(),
      changeFrequency: 'hourly',
      priority: 1.0,
    },
    {
      url: `${baseUrl}/articles`,
      lastModified: new Date(),
      changeFrequency: 'hourly',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/data-reports`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/author/dirza-aulia`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.85,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/editorial-standards`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/contact`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${baseUrl}/privacy`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${baseUrl}/terms`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${baseUrl}/dmca`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.5,
    },
  ];

  const articles = await getPublishedArticles().catch(() => []);
  const articleRoutes: MetadataRoute.Sitemap = articles.map((art) => ({
    url: `${baseUrl}/articles/${art.slug}`,
    lastModified: new Date(art.updatedAt || art.publishedAt),
    changeFrequency: 'weekly',
    priority: 0.9,
  }));

  const dataReportRoutes: MetadataRoute.Sitemap = getAllDataReports().map((rep) => ({
    url: `${baseUrl}/data-reports/${rep.slug}`,
    lastModified: new Date(rep.updatedAt || rep.publishedAt),
    changeFrequency: 'weekly',
    priority: 0.9,
  }));

  let matchRoutes: MetadataRoute.Sitemap = [];
  try {
    const { data } = await database
      .from('matches')
      .select<MatchRecord[]>('id,utc_date,status,competition_id,season,home_team,away_team,recap_analysis,editorial_story,formations,statistics,events')
      .order('utc_date', { ascending: false })
      .limit(200);
    matchRoutes = (data || [])
      .filter((m) => isSubstantiveMatchContent(m))
      .slice(0, 100)
      .map((m) => ({
        url: `${baseUrl}/match/${m.id}`,
        lastModified: m.utc_date ? new Date(m.utc_date) : new Date(),
        changeFrequency: 'weekly',
        priority: 0.75,
      }));
  } catch {
    matchRoutes = [];
  }

  return [...staticRoutes, ...articleRoutes, ...dataReportRoutes, ...matchRoutes];
}
