'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useParams, usePathname } from 'next/navigation';
import { AlertCircle } from 'lucide-react';
import Link from 'next/link';
import { MatchRecord } from '@/lib/database';
import { resolveMatchPlaybackProps, useServerMatchPlayback } from '@/components/match/matchPlayHelper';
import { useMatchDetailData } from '@/hooks/useMatchDetailData';
import { useSpoilerFree } from '@/hooks/useSpoilerFree';
import { useUserRegion } from '@/hooks/useUserRegion';
import AdSenseBanner from '@/components/ads/AdSenseBanner';
import MatchCentreHeader from '@/components/match/MatchCentreHeader';
import MatchSidebar from '@/components/match/MatchSidebar';
import MatchTacticalBoxscore from '@/components/match/MatchTacticalBoxscore';
import MatchFanPollCard from '@/components/match/MatchFanPollCard';
import MatchDayGearSection from '@/components/affiliate/MatchDayGearSection';
import MatchBroadcasterAffiliateCard from '@/components/affiliate/MatchBroadcasterAffiliateCard';
import { isWebAffiliateEnabled } from '@/lib/affiliate/amazon';
import MatchScoreboardBanner from '@/components/match/MatchScoreboardBanner';
import MatchDetailVideoPlayer from '@/components/match/MatchDetailVideoPlayer';
import MatchDetailSpoilerCard from '@/components/match/MatchDetailSpoilerCard';
import MatchActionToolbar from '@/components/match/MatchActionToolbar';
import MatchTitleRaceCard from '@/components/match/MatchTitleRaceCard';
import MatchProUpsellCard from '@/components/match/MatchProUpsellCard';
import MatchCentreSkeleton from '@/components/match/MatchCentreSkeleton';
import WidgetErrorBoundary from '@/components/common/WidgetErrorBoundary';
import { trackMatchView, trackMatchClick, trackVideoPlay, trackScreenView } from '@/lib/analytics';

interface MatchDetailClientProps {
  initialMatch: MatchRecord | null;
  initialRecap?: string | null;
  initialRelated?: { highlights: MatchRecord[]; fixtures: MatchRecord[] };
  expectedId?: string;
}

export default function MatchDetailClient({
  initialMatch,
  initialRecap,
  initialRelated,
  expectedId,
}: MatchDetailClientProps) {
  const params = useParams();
  const pathname = usePathname();

  const activeUrlId = useMemo(() => {
    if (params?.id && typeof params.id === 'string' && params.id !== 'index') return params.id;
    if (pathname) {
      const m = pathname.match(/\/match\/([^/?#]+)/);
      if (m && m[1] && m[1] !== 'index' && m[1] !== 'index.html') return m[1];
    }
    return expectedId || null;
  }, [params?.id, pathname, expectedId]);

  const { match, espnSummary, tactics, recapAnalysis, related, isLoading, showMatchAds } = useMatchDetailData(
    initialMatch,
    initialRecap,
    initialRelated,
    activeUrlId,
  );

  const [hasHydrated, setHasHydrated] = useState(false);
  const { isSpoilerFree } = useSpoilerFree();
  const { country } = useUserRegion();
  const [isScoreRevealed, setIsScoreRevealed] = useState(!isSpoilerFree);

  const matchId = match?.id;
  const serverPlayback = useServerMatchPlayback(matchId, country);
  const matchHomeName = match?.home_team_name;
  const matchAwayName = match?.away_team_name;
  const matchCompetitionName = match?.competition_name;

  useEffect(() => {
    const hydrationTimer = setTimeout(() => {
      setHasHydrated(true);
      setIsScoreRevealed(!isSpoilerFree);
    }, 0);
    trackMatchDetailVisit(matchId, matchHomeName, matchAwayName, matchCompetitionName);
    return () => clearTimeout(hydrationTimer);
  }, [isSpoilerFree, matchId, matchHomeName, matchAwayName, matchCompetitionName]);

  const homeName = match?.home_team_name || match?.home_team || 'Home';
  const awayName = match?.away_team_name || match?.away_team || 'Away';
  const compName = match?.competition_name || 'Match Highlights';

  const isPendingMismatch = hasHydrated && activeUrlId && match && String(match.id) !== String(activeUrlId);

  if (isLoading || isPendingMismatch || !match) {
    return !isLoading && !match ? <MatchNotFoundState /> : <MatchCentreSkeleton />;
  }

  const formattedDate = match.utc_date
    ? new Date(match.utc_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : '2026/27';
  const { playerVideoId, isRegionBlocked, effectivePlaybackMode } = resolveMatchPlaybackProps(match, country, serverPlayback);
  const toolsHref = `/tools?tab=h2h&matchId=${encodeURIComponent(String(match.id || ''))}&home=${encodeURIComponent(homeName)}&away=${encodeURIComponent(awayName)}&comp=${encodeURIComponent(match.competition_id || 'PL')}`;

  return (
    <article className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-5 space-y-4">
      <MatchCentreHeader
        title={`${homeName} vs ${awayName}`}
        competitionName={compName}
        homeName={homeName}
        awayName={awayName}
        matchId={match.id}
        status={match.status}
        stage={match.round_name || match.stage || (match.matchday ? `Matchday ${match.matchday}` : null)}
        season={match.season}
        gameInfo={espnSummary?.gameInfo}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-4">
          {playerVideoId && (
            <WidgetErrorBoundary title="Video player unavailable">
              <MatchDetailVideoPlayer
                key={playerVideoId}
                videoId={playerVideoId}
                playbackMode={effectivePlaybackMode}
                regionBlockedCountry={isRegionBlocked ? country : null}
                homeName={homeName}
                awayName={awayName}
                competitionName={compName}
                isSpoilerFree={isSpoilerFree}
                isScoreRevealed={isScoreRevealed}
                onRevealScore={() => setIsScoreRevealed(true)}
                onVideoPlay={() => {
                  trackVideoPlay(playerVideoId, `${homeName} vs ${awayName}`);
                }}
              />
            </WidgetErrorBoundary>
          )}
          <MatchActionToolbar
            title={`${homeName} vs ${awayName}`}
            subtitle={`${compName} • ${formattedDate}`}
            matchId={match.id}
            venueName={espnSummary?.gameInfo?.venueName}
            attendance={espnSummary?.gameInfo?.attendance}
            toolsHref={toolsHref}
          />

          <MatchScoreboardBanner
            match={match}
            homeName={homeName}
            awayName={awayName}
            isSpoilerFree={isSpoilerFree}
            isScoreRevealed={isScoreRevealed}
            onRevealScore={() => setIsScoreRevealed(true)}
            onHideScore={() => setIsScoreRevealed(false)}
          />

          {isWebAffiliateEnabled() && (
            <div className="lg:hidden">
              <MatchBroadcasterAffiliateCard
                competitionId={match.competition_id}
                competitionName={compName}
              />
            </div>
          )}

          {showMatchAds && <AdSenseBanner slotId="5616816386" format="horizontal" />}

          {(match.status === 'FINISHED' || match.status === 'AWARDED') && isSpoilerFree && !isScoreRevealed ? (
            <MatchDetailSpoilerCard onRevealScore={() => setIsScoreRevealed(true)} />
          ) : (
            <>
              <WidgetErrorBoundary title="Match statistics unavailable">
                <MatchTacticalBoxscore
                  match={match}
                  espnSummary={espnSummary}
                  tactics={tactics}
                  recapAnalysis={recapAnalysis}
                  isScoreRevealed={isScoreRevealed}
                  onRevealScore={() => setIsScoreRevealed(true)}
                />
              </WidgetErrorBoundary>
              <MatchFanPollCard
                matchId={String(match.id)}
                homeName={homeName}
                awayName={awayName}
                playerRatings={tactics?.player_ratings}
              />
              {isWebAffiliateEnabled() && (
                <MatchDayGearSection
                  homeName={homeName}
                  homeCrest={match.home_team_crest}
                  awayName={awayName}
                  awayCrest={match.away_team_crest}
                />
              )}
            </>
          )}
        </div>

        <div className="lg:col-span-4 space-y-4">
          {isWebAffiliateEnabled() && (
            <div className="hidden lg:block">
              <MatchBroadcasterAffiliateCard
                competitionId={match.competition_id}
                competitionName={compName}
              />
            </div>
          )}
          <MatchTitleRaceCard
            competitionId={match.competition_id}
            competitionName={compName}
            homeName={homeName}
            awayName={awayName}
          />
          <MatchSidebar
            competitionName={match.competition_name}
            highlights={related.highlights}
            fixtures={related.fixtures}
          />
          <MatchProUpsellCard />
          {showMatchAds && <AdSenseBanner slotId="5616816386" format="rectangle" />}
        </div>
      </div>
    </article>
  );
}

function MatchNotFoundState() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center space-y-4">
      <div className="inline-flex p-3 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20 mb-2">
        <AlertCircle className="w-8 h-8" />
      </div>
      <h1 className="text-xl font-black text-white">Match Not Found</h1>
      <p className="text-sm text-white/50 max-w-md mx-auto">
        The requested match could not be found or has not been synchronized yet.
      </p>
      <div className="pt-4">
        <Link
          href="/fixtures"
          className="inline-flex items-center px-5 py-2.5 rounded-xl bg-[#DFFF00] hover:bg-[#cbe800] text-[#0A0A0C] text-xs font-tech font-black uppercase tracking-wider transition-all shadow-[0_0_15px_rgba(223,255,0,0.3)]"
        >
          Browse Upcoming Fixtures
        </Link>
      </div>
    </div>
  );
}

function trackMatchDetailVisit(
  matchId?: string | number,
  homeName?: string,
  awayName?: string,
  competitionName?: string,
) {
  if (!matchId) return;
  const h = homeName || 'Home';
  const a = awayName || 'Away';
  trackScreenView('Match Detail', competitionName);
  trackMatchView(String(matchId), h, a);
  trackMatchClick(String(matchId), `${h} vs ${a}`, competitionName);
}
