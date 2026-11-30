-- Migration: 20261129_create_editorial_articles.sql
-- Description: Create public.editorial_articles table for long-form football tactical dossiers,
-- enabling PostgREST read access for web_anon and automated curation via core-go.

CREATE TABLE IF NOT EXISTS public.editorial_articles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL,
    author_name TEXT NOT NULL DEFAULT 'Dirza Aulia',
    author_role TEXT NOT NULL DEFAULT 'Lead Tactical Analyst & Football Editor',
    author_avatar TEXT NOT NULL DEFAULT '/app_icon.png',
    author_bio TEXT NOT NULL DEFAULT 'Software architect and tactical football analyst specializing in European spatial metrics, Zone 14 progression, and Expected Goals modeling.',
    published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    read_time TEXT NOT NULL DEFAULT '8 min read',
    category TEXT NOT NULL,
    tags TEXT[] NOT NULL DEFAULT '{}',
    excerpt TEXT NOT NULL,
    hero_image TEXT NOT NULL DEFAULT '/app_icon.png',
    content TEXT[] NOT NULL,
    key_tactical_takeaways TEXT[] NOT NULL DEFAULT '{}',
    related_league TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
    source TEXT NOT NULL DEFAULT 'editorial',
    word_count INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_editorial_articles_status_published
    ON public.editorial_articles(status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_editorial_articles_category
    ON public.editorial_articles(category);
CREATE INDEX IF NOT EXISTS idx_editorial_articles_related_league
    ON public.editorial_articles(related_league);

ALTER TABLE public.editorial_articles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read published editorial articles" ON public.editorial_articles;
CREATE POLICY "Public read published editorial articles"
    ON public.editorial_articles
    FOR SELECT
    TO web_anon
    USING (status = 'published');

GRANT SELECT ON public.editorial_articles TO web_anon;
GRANT ALL ON public.editorial_articles TO postgres;

NOTIFY pgrst, 'reload schema';
