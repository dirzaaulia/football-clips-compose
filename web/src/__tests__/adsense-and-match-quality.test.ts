import { describe, it, expect } from 'vitest';
import {
  generateAlgorithmicTacticalRecap,
  isCleanEditorialStory,
  isSubstantiveMatchContent,
} from '@/lib/match-analysis';
import { buildClubEditorialSummary, buildLeagueEditorialSummary } from '@/lib/hub-editorial';
import { isAdSenseEligiblePath } from '@/components/common/AdSenseScript';
import { isWebAffiliateEnabled } from '@/lib/affiliate/amazon';
import type { MatchRecord } from '@/lib/database';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

function makeStubMatch(overrides: Partial<MatchRecord> = {}): MatchRecord {
  return {
    id: '401999999',
    competition_id: 'PL',
    competition_name: 'Premier League',
    season: 2026,
    utc_date: '2026-11-28T15:00:00Z',
    status: 'FINISHED',
    home_team: 'Arsenal',
    home_team_name: 'Arsenal',
    away_team: 'Chelsea',
    away_team_name: 'Chelsea',
    home_score: 2,
    away_score: 1,
    ...overrides,
  };
}

describe('AdSense Content Quality & Match Integrity', () => {
  it('never emits fake fallback formations or possession/shot stats', () => {
    const recap = generateAlgorithmicTacticalRecap(makeStubMatch());
    expect(recap).not.toContain('Structured 4-3-3');
    expect(recap).not.toContain('Adaptive 4-2-3-1');
    expect(recap).not.toContain('52%');
    expect(recap).not.toContain('48%');
    expect(recap).toContain('Arsenal 2 - 1 Chelsea');
  });

  it('rejects syndicated external snippets with Continue reading or short length', () => {
    expect(
      isCleanEditorialStory(
        'Short summary. Continue reading... ' + 'word '.repeat(130),
      ),
    ).toBe(false);
    expect(isCleanEditorialStory('Short 1-sentence stub.')).toBe(false);
    const validEssay = Array.from({ length: 140 }, (_, i) => `tacticalword${i}`).join(' ');
    expect(isCleanEditorialStory(validEssay)).toBe(true);
  });

  it('flags thin match records or formations-only stubs as non-substantive', () => {
    expect(isSubstantiveMatchContent(makeStubMatch())).toBe(false);
    expect(
      isSubstantiveMatchContent(
        makeStubMatch({
          formations: {
            home: { formation: '4-3-3', starters: [] },
            away: { formation: '4-2-3-1', starters: [] },
          },
        }),
      ),
    ).toBe(false);
    expect(
      isSubstantiveMatchContent(
        makeStubMatch({
          formations: {
            home: { formation: '4-3-3', starters: [] },
            away: { formation: '4-2-3-1', starters: [] },
          },
          statistics: {
            home: { possessionPct: '55%' },
            away: { possessionPct: '45%' },
          },
          events: [
            {
              id: 'evt-1',
              clock: '12\'',
              type: 'Goal',
              type_text: 'Goal',
              side: 'home',
              player: 'Saka',
              text: 'Goal by Saka',
              scoring_play: true,
            },
            {
              id: 'evt-2',
              clock: '64\'',
              type: 'Goal',
              type_text: 'Goal',
              side: 'home',
              player: 'Havertz',
              text: 'Goal by Havertz',
              scoring_play: true,
            },
          ],
        }),
      ),
    ).toBe(true);
  });

  it('generates substantive data-backed editorial summaries for club & league hubs', () => {
    const matches = [makeStubMatch({ id: '1' }), makeStubMatch({ id: '2' }), makeStubMatch({ id: '3' })];
    const clubSummary = buildClubEditorialSummary(
      {
        id: 1,
        slug: 'arsenal',
        name: 'Arsenal',
        leagueCode: 'PL',
        leagueName: 'Premier League',
        crest: '',
      },
      matches,
    );
    const clubWords = clubSummary.paragraphs.join(' ').split(/\s+/).length;
    expect(clubWords).toBeGreaterThan(140);
    expect(clubSummary.stats.wins).toBe(3);

    const leagueSummary = buildLeagueEditorialSummary(
      { code: 'PL', name: 'Premier League', category: 'Domestic Leagues' },
      matches,
      [],
    );
    const leagueWords = leagueSummary.paragraphs.join(' ').split(/\s+/).length;
    expect(leagueWords).toBeGreaterThan(100);
    expect(leagueSummary.avgGoalsPerMatch).toBe('3.00');
  });

  it('restricts AdSense script loading strictly to editorial routes and gates affiliate flag', () => {
    expect(isAdSenseEligiblePath('/')).toBe(true);
    expect(isAdSenseEligiblePath('/articles')).toBe(true);
    expect(isAdSenseEligiblePath('/articles/some-essay')).toBe(true);
    expect(isAdSenseEligiblePath('/author/dirza-aulia')).toBe(true);
    expect(isAdSenseEligiblePath('/match/401885371')).toBe(false);
    expect(isAdSenseEligiblePath('/fixtures')).toBe(false);
    expect(isAdSenseEligiblePath('/standings')).toBe(false);
    expect(isAdSenseEligiblePath('/tools')).toBe(false);
    expect(isAdSenseEligiblePath('/shorts')).toBe(false);
    expect(isAdSenseEligiblePath('/privacy')).toBe(false);
    expect(isAdSenseEligiblePath('/telemetry')).toBe(false);
    expect(isWebAffiliateEnabled()).toBe(false);
  });

  it('keeps empty interactive shells noindex and excludes them from sitemap.ts', () => {
    const sitemapSrc = readFileSync(join(process.cwd(), 'src/app/sitemap.ts'), 'utf8');
    expect(sitemapSrc).not.toContain('/fixtures');
    expect(sitemapSrc).not.toContain('/standings');
    expect(sitemapSrc).not.toContain('/tools');

    for (const rel of ['src/app/fixtures/layout.tsx', 'src/app/standings/layout.tsx', 'src/app/tools/page.tsx', 'src/app/match/layout.tsx']) {
      const src = readFileSync(join(process.cwd(), rel), 'utf8');
      expect(src).toMatch(/index:\s*false/);
    }
  });

  it('eliminates internal jargon labels from editorial and hero components', () => {
    const files = [
      'src/components/articles/ArticleHeader.tsx',
      'src/components/articles/ArticleTacticalBanner.tsx',
      'src/components/tools/TacticalZone14OverloadEngine.tsx',
      'src/components/standings/StandingsClubAnalyticsTab.tsx',
    ];
    for (const rel of files) {
      const src = readFileSync(join(process.cwd(), rel), 'utf8');
      expect(src).not.toContain('ZONE 14 SPATIAL MODEL');
      expect(src).not.toContain('ORIGINAL EDITORIAL DOSSIER');
      expect(src).not.toContain('LIVE STANDINGS TELEMETRY');
      expect(src).not.toContain('Intelligence Hub');
      expect(src).not.toContain('Tactical Lab');
    }
  });

  it('keeps all editorial SVG covers valid XML without unescaped ampersands', () => {
    const dir = join(process.cwd(), 'public/editorial');
    const svgs = readdirSync(dir).filter((f) => f.endsWith('.svg'));
    expect(svgs.length).toBeGreaterThanOrEqual(7);
    const badAmp = /&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/;
    for (const file of svgs) {
      const src = readFileSync(join(dir, file), 'utf8');
      expect(badAmp.test(src), `Unescaped '&' in ${file}`).toBe(false);
    }
  });

  it('allows /_next/ assets in robots.ts and exposes static AdSense script in layout.tsx', () => {
    const robotsSrc = readFileSync(join(process.cwd(), 'src/app/robots.ts'), 'utf8');
    expect(robotsSrc).not.toContain('/_next/');
    const layoutSrc = readFileSync(join(process.cwd(), 'src/app/layout.tsx'), 'utf8');
    expect(layoutSrc).toContain('pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6717632447198427');
    const adScriptSrc = readFileSync(join(process.cwd(), 'src/components/common/AdSenseScript.tsx'), 'utf8');
    expect(adScriptSrc).not.toContain('void pathname;');
    expect(adScriptSrc).toContain('pauseAdRequests');
    const headerSrc = readFileSync(join(process.cwd(), 'src/components/articles/ArticleHeader.tsx'), 'utf8');
    expect(headerSrc).not.toContain('Verified Editor');
    const relatedSrc = readFileSync(join(process.cwd(), 'src/components/articles/RelatedArticlesGrid.tsx'), 'utf8');
    expect(relatedSrc).not.toContain('Tactical Dossiers');
    const feedTabSrc = readFileSync(join(process.cwd(), 'src/components/feed/HomeEditorialFeedTab.tsx'), 'utf8');
    expect(feedTabSrc).not.toContain('All Dossiers');
    const footerSrc = readFileSync(join(process.cwd(), 'src/components/layout/Footer.tsx'), 'utf8');
    expect(footerSrc).not.toContain('href="/info"');
  });

  it('removes false Opta, Football-Data.org, and fake credential claims from public pages', () => {
    const pages = [
      'src/app/articles/page.tsx',
      'src/app/articles/[slug]/page.tsx',
      'src/app/author/dirza-aulia/page.tsx',
      'src/app/editorial-standards/page.tsx',
      'src/app/about/page.tsx',
      'src/app/contact/page.tsx',
      'src/components/feed/HomeStandingsSnapshotRail.tsx',
    ];
    for (const rel of pages) {
      const src = readFileSync(join(process.cwd(), rel), 'utf8');
      expect(src, `Opta found in ${rel}`).not.toMatch(/opta/i);
      expect(src, `Football-Data.org found in ${rel}`).not.toMatch(/football-data\.org/i);
      expect(src, `Accredited analyst found in ${rel}`).not.toMatch(/accredited tactical analyst/i);
      expect(src, `Fake Haaland snapshot found in ${rel}`).not.toContain('Erling Haaland');
    }
  });
});
