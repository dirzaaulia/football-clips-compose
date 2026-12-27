import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import InfiniteScrollSentinel from '@/components/feed/InfiniteScrollSentinel';
import HomeEditorialHero from '@/components/feed/HomeEditorialHero';
import type { UnifiedArticleItem } from '@/lib/unified-articles';

const sampleItem: UnifiedArticleItem = {
  slug: 'sample-report',
  title: 'Sample Match Report',
  excerpt: 'Short summary.',
  category: 'Match Report',
  filterGroup: 'Match Reports',
  publishedAt: '2026-12-26T12:00:00Z',
  updatedAt: '2026-12-26T12:00:00Z',
  readTime: '3 min read',
  authorName: 'Dirza Aulia',
  relatedLeague: 'Premier League',
  heroImage: '/editorial/covers/sample-report.svg',
  kind: 'data',
};

describe('highlights-first homepage and unified articles', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => { root.unmount(); });
    container.remove();
  });

  it('places #highlights before HomeEditorialHero and removes feedTab switcher', () => {
    const pageSrc = readFileSync(join(process.cwd(), 'src/app/page.tsx'), 'utf8');
    expect(pageSrc.indexOf('id="highlights"')).toBeGreaterThan(-1);
    expect(pageSrc.indexOf('id="highlights"')).toBeLessThan(pageSrc.indexOf('<HomeEditorialHero'));
    expect(pageSrc).not.toContain('HomeDataReportsStrip');
    const feedSrc = readFileSync(join(process.cwd(), 'src/components/feed/HomeInteractiveFeed.tsx'), 'utf8');
    expect(feedSrc).not.toContain('feedTab');
    expect(feedSrc).not.toContain('IntersectionObserver');
  });

  it('removes defensive neutral / What We Cover / Original Data Reports copy', () => {
    const heroSrc = readFileSync(join(process.cwd(), 'src/components/feed/HomeEditorialHero.tsx'), 'utf8');
    const coverSrc = readFileSync(join(process.cwd(), 'scripts/generate-article-covers.mjs'), 'utf8');
    const navSrc = readFileSync(join(process.cwd(), 'src/components/layout/TopHeaderNav.tsx'), 'utf8');
    expect(heroSrc).not.toContain('What We Cover Every Matchweek');
    expect(heroSrc).not.toMatch(/neutral/i);
    expect(coverSrc).not.toContain('NEUTRAL MATCH RECAP');
    expect(navSrc).not.toContain('/data-reports');
  });

  it('renders manual Load More Highlights button instead of auto-scroll', async () => {
    const onLoadMore = vi.fn();
    await act(async () => {
      root.render(<InfiniteScrollSentinel loadingMore={false} hasMore={true} hasMatches={true} initialLoading={false} onLoadMore={onLoadMore} />);
    });
    const btn = container.querySelector('button');
    expect(btn?.textContent).toContain('Load More Highlights');
    await act(async () => { btn?.click(); });
    expect(onLoadMore).toHaveBeenCalledTimes(1);

    await act(async () => {
      root.render(<InfiniteScrollSentinel loadingMore={false} hasMore={false} hasMatches={true} initialLoading={false} onLoadMore={onLoadMore} />);
    });
    expect(container.querySelector('button')).toBeNull();
  });

  it('renders HomeEditorialHero heading as h2 so page keeps single h1 at top', async () => {
    await act(async () => {
      root.render(<HomeEditorialHero items={[sampleItem]} totalCount={1} />);
    });
    expect(container.querySelector('h1')).toBeNull();
    expect(container.querySelector('h2')?.textContent).toContain('Latest Articles');
  });
});
