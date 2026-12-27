import { cache } from 'react';
import { database } from './database';

export interface EditorialArticle {
  slug: string;
  title: string;
  subtitle: string;
  author: {
    name: string;
    role: string;
    avatar: string;
    bio: string;
  };
  publishedAt: string;
  updatedAt: string;
  readTime: string;
  category: string;
  tags: string[];
  excerpt: string;
  heroImage: string;
  content: string[];
  keyTacticalTakeaways: string[];
  relatedLeague: string;
  source?: string;
}

interface EditorialArticleRow {
  slug: string;
  title: string;
  subtitle: string;
  author_name: string;
  author_role: string;
  author_avatar: string;
  author_bio: string;
  published_at: string;
  updated_at: string;
  read_time: string;
  category: string;
  tags: string[] | null;
  excerpt: string;
  hero_image: string;
  content: string[] | null;
  key_tactical_takeaways: string[] | null;
  related_league: string;
  source?: string | null;
}

function mapRowToArticle(row: EditorialArticleRow): EditorialArticle {
  return {
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle,
    author: {
      name: row.author_name || 'Dirza Aulia',
      role: row.author_role || 'Founder & Football Fan',
      avatar: row.author_avatar || '/app_icon.png',
      bio: row.author_bio || '',
    },
    publishedAt: row.published_at,
    updatedAt: row.updated_at,
    readTime: row.read_time || '4 min read',
    category: row.category,
    tags: Array.isArray(row.tags) ? row.tags : [],
    excerpt: row.excerpt,
    heroImage: row.hero_image || '/app_icon.png',
    content: Array.isArray(row.content) ? row.content : [],
    keyTacticalTakeaways: Array.isArray(row.key_tactical_takeaways) ? row.key_tactical_takeaways : [],
    relatedLeague: row.related_league,
    source: row.source || 'editorial',
  };
}

export const getPublishedArticles = cache(async (): Promise<EditorialArticle[]> => {
  try {
    const { data, error } = await database
      .from('editorial_articles')
      .select('*')
      .eq('status', 'published')
      .order('published_at', { ascending: false })
      .limit(200);

    if (error || !data) {
      console.warn('Editorial articles query returned empty or error:', error?.message);
      return [];
    }

    return (data as unknown as EditorialArticleRow[]).map(mapRowToArticle);
  } catch (err) {
    console.error('Exception in getPublishedArticles:', err);
    return [];
  }
});

export const getArticleBySlug = cache(async (slug: string): Promise<EditorialArticle | null> => {
  try {
    const { data, error } = await database
      .from('editorial_articles')
      .select('*')
      .eq('slug', slug)
      .eq('status', 'published')
      .maybeSingle();

    if (error || !data) return null;
    return mapRowToArticle(data as unknown as EditorialArticleRow);
  } catch (err) {
    console.error('Exception in getArticleBySlug:', err);
    return null;
  }
});

export async function getRelatedArticles(
  currentSlug: string,
  category: string,
  limit: number = 3,
): Promise<EditorialArticle[]> {
  const all = await getPublishedArticles();
  const others = all.filter((a) => a.slug !== currentSlug);
  const sameCategory = others.filter((a) => a.category === category);
  const fallback = others.filter((a) => a.category !== category);
  return [...sameCategory, ...fallback].slice(0, limit);
}
