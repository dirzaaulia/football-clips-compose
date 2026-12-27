import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import {
  database,
  getLiveMatches,
  getStandingsByCompetition,
  normalizeMatch,
  MatchRecord,
  StandingRecord,
} from '@/lib/database';
import { enrichDatabaseMatch } from '@/lib/middleware-highlights';
import { getPublishedArticles, EditorialArticle } from '@/lib/editorial-repository';
import HomeInteractiveFeed from '@/components/feed/HomeInteractiveFeed';
import HomeEditorialHero from '@/components/feed/HomeEditorialHero';
import HomeDataReportsStrip from '@/components/feed/HomeDataReportsStrip';
import HomeStandingsSnapshotRail from '@/components/feed/HomeStandingsSnapshotRail';
import { SITE_URL } from '@/lib/site-config';
import { ChevronRight } from 'lucide-react';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Football Highlights & Clips - Match Reports, Highlights & Live Scores',
  description:
    'Independent fan-run hub for clear football match reports, official match highlights, live scores, fixtures, and league tables.',
  alternates: {
    canonical: `${SITE_URL}/`,
  },
  openGraph: {
    title: 'Football Highlights & Clips',
    description:
      'Match reports, official highlights, live scores, fixtures, and league tables across major football competitions.',
    url: SITE_URL,
    type: 'website',
  },
};

async function fetchHomePageData() {
  const FEED_COLS =
    'id,competition_id,competition_name,utc_date,status,home_team_id,away_team_id,home_team_name,away_team_name,home_team_crest,away_team_crest,home_score,away_score,highlight_video_id,backup_highlight_video_id,youtube_region_info,backup_youtube_region_info,alt_videos,matchday,season';
  const intlComps = ['UNL', 'CNL', 'WCQ_CONMEBOL', 'WCQ_AFC', 'WCQ_UEFA', 'WCQ_CONCACAF', 'WCQ_CAF', 'FRI'];
  let initialMatches: MatchRecord[] = [];
  let initialLiveMatches: MatchRecord[] = [];
  let recentHighlights: MatchRecord[] = [];
  let snapshotStandings: StandingRecord[] = [];
  let snapshotLabel = 'Champions League Standings';
  try {
    const [matchesRes, liveRes, recentHighlightsRes, intlHighlightsRes, uclStandings] = await Promise.all([
      database.from('matches').select(FEED_COLS).not('highlight_video_id', 'is', null).order('utc_date', { ascending: false }).limit(8),
      getLiveMatches(),
      database.from('matches').select(FEED_COLS).not('highlight_video_id', 'is', null).order('utc_date', { ascending: false }).limit(4),
      database.from('matches').select(FEED_COLS).in('competition_id', intlComps).not('highlight_video_id', 'is', null).order('utc_date', { ascending: false }).limit(2),
      getStandingsByCompetition('CL'),
    ]);
    const intl = ((intlHighlightsRes.data as unknown as Record<string, unknown>[]) || []).map(normalizeMatch).map(enrichDatabaseMatch);
    const general = ((matchesRes.data as unknown as Record<string, unknown>[]) || []).map(normalizeMatch).map(enrichDatabaseMatch);
    const recent = ((recentHighlightsRes.data as unknown as Record<string, unknown>[]) || []).map(normalizeMatch).map(enrichDatabaseMatch);
    initialMatches = [...new Map([...intl, ...general].map((m) => [m.id, m])).values()];
    recentHighlights = [...new Map([...intl, ...recent].map((m) => [m.id, m])).values()];
    initialLiveMatches = liveRes || [];
    snapshotStandings = uclStandings || [];
    if (snapshotStandings.length === 0) {
      snapshotStandings = await getStandingsByCompetition('PL');
      snapshotLabel = 'Premier League Standings';
    }
  } catch (err) {
    console.error('Failed to pre-fetch matches for SSR:', err);
  }
  const allArticles = await getPublishedArticles();
  const compactArticles: EditorialArticle[] = allArticles.map((art) => ({ ...art, content: [] }));
  return { initialMatches, initialLiveMatches, recentHighlights, snapshotStandings, snapshotLabel, compactArticles, totalArticles: allArticles.length };
}

export default async function HomePage() {
  const { initialMatches, initialLiveMatches, recentHighlights, snapshotStandings, snapshotLabel, compactArticles, totalArticles } =
    await fetchHomePageData();
  const featuredArticles = compactArticles.slice(0, 10);
  const homeTabArticles = compactArticles.slice(0, 12);
  const websiteSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Football Highlights & Clips',
    url: SITE_URL,
    potentialAction: { '@type': 'SearchAction', target: `${SITE_URL}/?q={search_term_string}`, 'query-input': 'required name=search_term_string' },
  };

  return (
    <div className="w-full">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }}
      />
      <div className="w-full bg-[#0D0E11] border-b border-white/5 py-1.5 px-3 sm:px-6 select-none">
        <div className="max-w-[1600px] mx-auto flex items-center justify-between text-xs font-tech uppercase tracking-wider text-white/60">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#DFFF00]" />
            <span className="text-white font-bold">Independent Fan Hub</span>
            <span className="hidden md:inline text-white/65">• Match Reports, Highlights &amp; Live Scores</span>
          </div>
          <Link href="/articles" className="text-[#DFFF00] underline underline-offset-2 hover:text-white font-bold flex items-center gap-1">
            <span>Match Reports ({totalArticles})</span>
            <ChevronRight className="w-3 h-3" />
          </Link>
        </div>
      </div>
      <HomeEditorialHero articles={featuredArticles} totalCount={totalArticles} />
      <HomeDataReportsStrip />
      <div id="highlights" className="scroll-mt-16">
        <HomeInteractiveFeed initialMatches={initialMatches} initialLiveMatches={initialLiveMatches} recentMatches={recentHighlights} articles={homeTabArticles} />
      </div>
      <div className="max-w-[1600px] w-full mx-auto px-3.5 sm:px-6 lg:px-8 2xl:px-10 py-8 space-y-8">
        <HomeStandingsSnapshotRail standings={snapshotStandings} competitionLabel={snapshotLabel} />
      </div>
    </div>
  );
}
