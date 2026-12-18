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
import HomeStandingsSnapshotRail from '@/components/feed/HomeStandingsSnapshotRail';
import { AnalyticalMissionSection, OfficialAppPromoSection } from '@/components/feed/HomePromoSections';
import { SITE_URL } from '@/lib/site-config';
import { ChevronRight } from 'lucide-react';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Football Highlights & Clips - Official Match Highlights, Live Scores & Analysis',
  description:
    'Watch verified official football match highlights, decisive goals, tactical debriefs, and use interactive H2H comparators for Premier League, Champions League, La Liga, and Serie A.',
  alternates: {
    canonical: `${SITE_URL}/`,
  },
  openGraph: {
    title: 'Football Highlights & Clips',
    description:
      'Official highlights, live scores, interactive tactical comparator, and tactical debriefs.',
    url: SITE_URL,
    type: 'website',
  },
};

function EditorialSpotlightRail({ articles }: { articles: EditorialArticle[] }) {
  return (
    <section className="pt-6 border-t border-white/10 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="w-1 h-5 rounded-full bg-[#DFFF00] shadow-[0_0_8px_rgba(223,255,0,0.4)]" />
          <div>
            <h2 className="font-scoreboard text-xl sm:text-2xl text-white tracking-wider uppercase">
              Tactical Analysis &amp; Debriefs
            </h2>
            <p className="text-xs text-[#A1A1AA]">
              Curated tactical breakdowns written by verified editorial contributors.
            </p>
          </div>
        </div>
        <Link
          href="/articles"
          className="font-tech text-xs font-bold text-[#DFFF00] hover:text-[#cbe800] transition flex items-center gap-1"
        >
          <span>View all articles</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {articles.map((article) => (
          <article
            key={article.slug}
            className="p-5 rounded-2xl bg-[#121316] border border-white/10 flex flex-col justify-between space-y-3 hover:border-[#DFFF00]/40 transition-all hover:-translate-y-0.5 shadow-sm"
          >
            <div>
              <div className="flex items-center justify-between text-xs font-bold text-[#DFFF00] mb-2 font-tech">
                <span className="px-2 py-0.5 rounded-full bg-[#DFFF00]/10 border border-[#DFFF00]/20 text-xs uppercase">
                  {article.category}
                </span>
                <span className="text-[#A1A1AA]">{article.readTime}</span>
              </div>
              <h3 className="text-sm font-extrabold text-white line-clamp-2 hover:text-[#DFFF00] transition-colors leading-snug">
                <Link href={`/articles/${article.slug}`}>{article.title}</Link>
              </h3>
              <p className="text-xs text-[#A1A1AA] line-clamp-2 mt-1.5 leading-relaxed font-tech">
                {article.excerpt}
              </p>
            </div>
            <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs text-[#A1A1AA] font-tech">
              <span>By {article.author.name}</span>
              <Link
                href={`/articles/${article.slug}`}
                className="font-bold text-[#DFFF00] underline underline-offset-2 hover:text-white inline-flex items-center gap-0.5"
              >
                Read breakdown &rarr;
              </Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

async function fetchHomePageData() {
  const FEED_COLS =
    'id,competition_id,competition_name,utc_date,status,home_team_id,away_team_id,home_team_name,away_team_name,home_team_crest,away_team_crest,home_score,away_score,highlight_video_id,backup_highlight_video_id,youtube_region_info,backup_youtube_region_info,alt_videos,matchday,season';
  const intlComps = ['UNL', 'CNL', 'WCQ_CONMEBOL', 'WCQ_AFC', 'WCQ_UEFA', 'WCQ_CONCACAF', 'WCQ_CAF', 'FRI'];
  let initialMatches: MatchRecord[] = [];
  let initialLiveMatches: MatchRecord[] = [];
  let recentHighlights: MatchRecord[] = [];
  let snapshotStandings: StandingRecord[] = [];
  let snapshotLabel = 'UCL 36-Team League Phase Snapshot';
  try {
    const [matchesRes, liveRes, recentHighlightsRes, intlHighlightsRes, uclStandings] = await Promise.all([
      database.from('matches').select(FEED_COLS).not('highlight_video_id', 'is', null).order('utc_date', { ascending: false }).limit(8),
      getLiveMatches(),
      database.from('matches').select(FEED_COLS).not('highlight_video_id', 'is', null).order('utc_date', { ascending: false }).limit(4),
      database.from('matches').select(FEED_COLS).in('competition_id', intlComps).not('highlight_video_id', 'is', null).order('utc_date', { ascending: false }).limit(2),
      getStandingsByCompetition('uefa.champions'),
    ]);
    const intl = ((intlHighlightsRes.data as unknown as Record<string, unknown>[]) || []).map(normalizeMatch).map(enrichDatabaseMatch);
    const general = ((matchesRes.data as unknown as Record<string, unknown>[]) || []).map(normalizeMatch).map(enrichDatabaseMatch);
    const recent = ((recentHighlightsRes.data as unknown as Record<string, unknown>[]) || []).map(normalizeMatch).map(enrichDatabaseMatch);
    initialMatches = [...new Map([...intl, ...general].map((m) => [m.id, m])).values()];
    recentHighlights = [...new Map([...intl, ...recent].map((m) => [m.id, m])).values()];
    initialLiveMatches = liveRes || [];
    snapshotStandings = uclStandings || [];
    if (snapshotStandings.length === 0) {
      snapshotStandings = await getStandingsByCompetition('eng.1');
      snapshotLabel = 'Premier League Standings Snapshot';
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
  const featuredArticles = compactArticles.slice(0, 6);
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
            <span className="w-1.5 h-1.5 rounded-full bg-[#DFFF00] animate-pulse" />
            <span className="text-white font-bold">Matchday Coverage</span>
            <span className="hidden md:inline text-white/65">• Official Match Highlights &amp; Reports</span>
          </div>
          <Link href="/articles" className="text-[#DFFF00] underline underline-offset-2 hover:text-white font-bold flex items-center gap-1">
            <span>Articles ({totalArticles})</span>
            <ChevronRight className="w-3 h-3" />
          </Link>
        </div>
      </div>
      <HomeEditorialHero articles={featuredArticles} totalCount={totalArticles} />
      <HomeInteractiveFeed
        initialMatches={initialMatches}
        initialLiveMatches={initialLiveMatches}
        recentMatches={recentHighlights}
        articles={featuredArticles}
      />
      <div className="max-w-[1600px] w-full mx-auto px-3.5 sm:px-6 lg:px-8 2xl:px-10 py-8 space-y-8">
        <EditorialSpotlightRail articles={featuredArticles} />
        <AnalyticalMissionSection />
        <HomeStandingsSnapshotRail
          standings={snapshotStandings}
          competitionLabel={snapshotLabel}
        />
        <OfficialAppPromoSection />
      </div>
    </div>
  );
}
