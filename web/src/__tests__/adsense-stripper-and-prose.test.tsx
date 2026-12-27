import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ArticleProseBody, { expandArticleBlocks } from '@/components/articles/ArticleProseBody';
import { isEligibleAdSenseHtml } from '../../scripts/strip-adsense-non-eligible.mjs';

describe('ArticleProseBody heading separation', () => {
  it('splits embedded newlines so full paragraphs never land inside H2 tags', () => {
    const raw = [
      '## How the Match Unfolded\nFirst paragraph body.\n\nSecond paragraph body.\n### Key Saves\nBijlow made six saves.',
    ];
    const blocks = expandArticleBlocks(raw);
    expect(blocks).toEqual([
      '## How the Match Unfolded',
      'First paragraph body.',
      'Second paragraph body.',
      '### Key Saves',
      'Bijlow made six saves.',
    ]);

    const html = renderToStaticMarkup(<ArticleProseBody content={raw} />);
    const h2Matches = html.match(/<h2[^>]*>[\s\S]*?<\/h2>/gi) || [];
    expect(h2Matches).toHaveLength(1);
    expect(h2Matches[0]).toContain('How the Match Unfolded');
    expect(h2Matches[0]).not.toContain('First paragraph body');
    expect(html).toContain('<p');
    expect(html).toContain('Bijlow made six saves.');
  });
});

describe('strip-adsense-non-eligible allowlist', () => {
  it('keeps AdSense script strictly on indexable content-rich HTML routes', () => {
    expect(isEligibleAdSenseHtml('index.html')).toBe(true);
    expect(isEligibleAdSenseHtml('articles.html')).toBe(true);
    expect(isEligibleAdSenseHtml('articles/match-report-genoa-vs-udinese-2026-12-20.html')).toBe(true);
    expect(isEligibleAdSenseHtml('author/dirza-aulia.html')).toBe(true);

    for (const blocked of [
      '404.html',
      '_not-found.html',
      'telemetry.html',
      'telemetry/index.html',
      'shorts.html',
      'info.html',
      'settings.html',
      'store.html',
      'fixtures.html',
      'standings.html',
      'tools.html',
      'match.html',
      'match/401875045.html',
      'club/arsenal.html',
      'league/PL.html',
      'about.html',
      'contact.html',
      'editorial-standards.html',
      'privacy.html',
      'terms.html',
      'dmca.html',
    ]) {
      expect(isEligibleAdSenseHtml(blocked), blocked).toBe(false);
    }
  });
});
