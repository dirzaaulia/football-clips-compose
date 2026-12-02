import { MetadataRoute } from 'next';
import { database } from '@/lib/database';
import { getPublishedArticles } from '@/lib/editorial-repository';
import { ALL_SEO_COMPETITIONS, CURATED_SEO_CLUBS } from '@/lib/seo-catalog';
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
      url: `${baseUrl}/fixtures`,
      lastModified: new Date(),
      changeFrequency: 'hourly',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/tools`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.95,
    },
    {
      url: `${baseUrl}/standings`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/articles`,
      lastModified: new Date(),
      changeFrequency: 'hourly',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/shorts`,
      lastModified: new Date(),
      changeFrequency: 'hourly',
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

  const leagueRoutes: MetadataRoute.Sitemap = ALL_SEO_COMPETITIONS.map((comp) => ({
    url: `${baseUrl}/league/${encodeURIComponent(comp.code)}`,
    lastModified: new Date(),
    changeFrequency: 'daily',
    priority: 0.85,
  }));

  const clubRoutes: MetadataRoute.Sitemap = CURATED_SEO_CLUBS.map((club) => ({
    url: `${baseUrl}/club/${club.slug}`,
    lastModified: new Date(),
    changeFrequency: 'daily',
    priority: 0.8,
  }));

  let matchRoutes: MetadataRoute.Sitemap = [];
  try {
    const { data } = await database
      .from('matches')
      .select<{ id: number; utc_date?: string }[]>('id,utc_date')
      .not('highlight_video_id', 'is', null)
      .order('utc_date', { ascending: false })
      .limit(250);
    matchRoutes = (data || []).map((m) => ({
      url: `${baseUrl}/match/${m.id}`,
      lastModified: m.utc_date ? new Date(m.utc_date) : new Date(),
      changeFrequency: 'weekly',
      priority: 0.75,
    }));
  } catch {
    matchRoutes = [];
  }

  return [...staticRoutes, ...leagueRoutes, ...clubRoutes, ...articleRoutes, ...matchRoutes];
}
