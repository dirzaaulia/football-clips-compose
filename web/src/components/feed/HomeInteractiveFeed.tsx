'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { MatchRecord } from '@/lib/database';
import { extractFilterOptions } from '@/lib/middleware-highlights';
import { useCompetitions } from '@/hooks/useCompetitions';
import { isMatchForFavoriteClubs, useSupportedClubs } from '@/hooks/useSupportedClubs';
import { useInfiniteHighlights } from '@/hooks/useCatalogHighlights';
import { useMyClubs } from '@/hooks/useMyClubs';
import HeroBillboard from '@/components/hero/HeroBillboard';
import LeagueFilterSubBar from '@/components/layout/LeagueFilterSubBar';
import FeedLoadingSkeleton from '@/components/feed/FeedLoadingSkeleton';
import HomeHighlightsFeed from '@/components/feed/HomeHighlightsFeed';
import HomeEditorialFeedTab from '@/components/feed/HomeEditorialFeedTab';
import HomeModalsAndOverlays from '@/components/feed/HomeModalsAndOverlays';
import InfiniteScrollSentinel from '@/components/feed/InfiniteScrollSentinel';
import MyClubsStoreShelf from '@/components/affiliate/MyClubsStoreShelf';
import { EditorialArticle } from '@/lib/editorial-repository';
import { Tv, BookOpen } from 'lucide-react';
import { useSeason } from '@/hooks/useSeason';
import { useVideoPlayer } from '@/hooks/useVideoPlayer';
import { useMerchandisePreference } from '@/hooks/useMerchandisePreference';
import { trackScreenView, trackSessionStart } from '@/lib/analytics';
import { hasConsentDecision } from '@/lib/consent';
import { useWatchableHighlights } from '@/lib/playback-video';
import { isWebAffiliateEnabled } from '@/lib/affiliate/amazon';

interface HomeInteractiveFeedProps {
  initialMatches?: MatchRecord[];
  initialLiveMatches?: MatchRecord[];
  recentMatches?: MatchRecord[];
  articles?: EditorialArticle[];
}

export default function HomeInteractiveFeed({
  initialMatches = [],
  recentMatches,
  articles = [],
}: HomeInteractiveFeedProps) {
  const [feedTab, setFeedTab] = useState<'highlights' | 'editorial'>('highlights');
  const { selectedSeason } = useSeason();
  const { playVideo, closePlayer, isSideSheetOpen, activeMatch } = useVideoPlayer();
  const [selectedComp, setSelectedComp] = useState('ALL');
  const [isMyClubsActive, setIsMyClubsActive] = useState(false);
  const [isMyClubsModalOpen, setIsMyClubsModalOpen] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [showEducation, setShowEducation] = useState(false);
  const [activeVideoMatch, setActiveVideoMatch] = useState<MatchRecord | null>(null);
  const [isMountEntrance, setIsMountEntrance] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCountries] = useState<string[]>([]);
  const [selectedLeagues, setSelectedLeagues] = useState<string[]>([]);
  const { favoriteClubs, favoriteCount } = useMyClubs();
  const { isMerchandiseEnabled } = useMerchandisePreference();
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    trackSessionStart();
    trackScreenView('Home');
    const qParam = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('q') : null;
    const qTimer = qParam?.trim() ? setTimeout(() => setSearchQuery(qParam.trim()), 0) : null;
    const maybeOpenEdu = () => { if (typeof window !== 'undefined' && hasConsentDecision() && !localStorage.getItem('is_spoiler_free_configured')) setShowEducation(true); };
    const eduTimer = setTimeout(maybeOpenEdu, 800);
    window.addEventListener('fc-consent-changed', maybeOpenEdu);
    const timer = setTimeout(() => setIsMountEntrance(false), 300);
    return () => { if (qTimer) clearTimeout(qTimer); clearTimeout(eduTimer); clearTimeout(timer); window.removeEventListener('fc-consent-changed', maybeOpenEdu); };
  }, []);

  const competitions = useCompetitions();
  const dynamicCompIds = useMemo(
    () => competitions.map((c) => c.competitionId).filter((id): id is string => Boolean(id && id !== 'ALL')),
    [competitions],
  );

  const isDefaultFeed = selectedComp === 'ALL' && selectedSeason === 2026 && !searchQuery.trim();
  const catalog = useInfiniteHighlights(selectedComp, selectedSeason, 20, searchQuery, dynamicCompIds);

  const loaded = useMemo(
    () => (catalog.highlights.length > 0 ? catalog.highlights : isDefaultFeed ? initialMatches : []),
    [catalog.highlights, isDefaultFeed, initialMatches],
  );
  const matches = useWatchableHighlights(loaded);

  const isFeedLoading = (catalog.isLoading || catalog.isFetching) && matches.length === 0;
  const loading = { initial: isFeedLoading, more: catalog.isLoadingMore, hasMore: catalog.hasMore };
  const handleLoadMore = catalog.loadMore;

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !loading.hasMore || loading.initial || catalog.error) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) handleLoadMore();
    }, { rootMargin: '400px' });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [handleLoadMore, loading.hasMore, loading.initial, catalog.error]);

  const { leagues } = useMemo(() => extractFilterOptions(matches), [matches]);
  const supportedClubs = useSupportedClubs();

  const displayedMatches = useMemo(() => {
    return matches.filter((m) => {
      if (isMyClubsActive && favoriteClubs.size > 0 && !isMatchForFavoriteClubs(m.home_team, m.away_team, favoriteClubs, supportedClubs)) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const home = (m.home_team_name || m.home_team).toLowerCase();
        const away = (m.away_team_name || m.away_team).toLowerCase();
        if (!home.includes(q) && !away.includes(q)) return false;
      }
      if (selectedCountries.length > 0 && (!m.country_name || !selectedCountries.includes(m.country_name))) return false;
      if (selectedLeagues.length > 0 && !selectedLeagues.includes(m.competition_name)) return false;
      return true;
    });
  }, [matches, isMyClubsActive, favoriteClubs, searchQuery, selectedCountries, selectedLeagues, supportedClubs]);

  const activeFilterCount = (searchQuery ? 1 : 0) + selectedCountries.length + selectedLeagues.length;

  const heroPool = initialMatches.length > 0 ? initialMatches : recentMatches?.length ? recentMatches : matches;
  const heroCandidateMatches = useWatchableHighlights(heroPool);

  return (
    <div className="w-full">
      {/* 1. Full-Bleed Edge-to-Edge DAZN Hero Billboard */}
      <HeroBillboard
        matches={heroCandidateMatches}
        match={heroCandidateMatches[0]}
        onPlay={(m) => { setActiveVideoMatch(m); playVideo(m); }}
        isLoading={(isMountEntrance || isFeedLoading) && heroCandidateMatches.length === 0}
      />

      {/* 2. Top-Level Tab Selector (Highlights & Clips vs Editorial & Analysis) */}
      <div className="max-w-[1600px] w-full mx-auto px-3.5 sm:px-6 lg:px-8 2xl:px-10 pt-4 pb-2">
        <div className="flex items-center gap-2 p-1 bg-[#121316] border border-white/10 rounded-2xl w-fit shadow-lg">
          <button
            type="button"
            onClick={() => setFeedTab('highlights')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer ${
              feedTab === 'highlights'
                ? 'bg-[#DFFF00] text-[#0A0A0C] shadow-[0_0_12px_rgba(223,255,0,0.3)]'
                : 'text-white/60 hover:text-white'
            }`}
          >
            <Tv className="w-4 h-4" />
            <span>Highlights &amp; Clips</span>
          </button>
          <button
            type="button"
            onClick={() => setFeedTab('editorial')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer ${
              feedTab === 'editorial'
                ? 'bg-[#DFFF00] text-[#0A0A0C] shadow-[0_0_12px_rgba(223,255,0,0.3)]'
                : 'text-white/60 hover:text-white'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Editorial &amp; Analysis</span>
            {articles && articles.length > 0 && (
              <span
                className={`text-xs px-2 py-0.5 rounded-full font-black ${
                  feedTab === 'editorial'
                    ? 'bg-[#0A0A0C] text-[#DFFF00]'
                    : 'bg-white/10 text-white/80'
                }`}
              >
                {articles.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {feedTab === 'editorial' ? (
        <div className="max-w-[1600px] w-full mx-auto px-3.5 sm:px-6 lg:px-8 2xl:px-10 py-4">
          <HomeEditorialFeedTab articles={articles} />
        </div>
      ) : (
        <>
          {/* 3. Horizontal Supported Competitions Filter Bar */}
          <LeagueFilterSubBar
            selectedComp={selectedComp}
            onSelectComp={(comp) => { setIsMyClubsActive(false); setSelectedComp(comp); }}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            favoriteCount={favoriteCount}
            isMyClubsActive={isMyClubsActive}
            onToggleMyClubs={() => setIsMyClubsActive((prev) => !prev)}
            onOpenFilter={() => setIsFilterOpen(true)}
            activeFilterCount={activeFilterCount}
          />

          {/* 4. Modern Vertical Grid List with Infinite Scroll (Chronological Newest Matches) */}
          <div className="max-w-[1600px] w-full mx-auto px-3.5 sm:px-6 lg:px-8 2xl:px-10 py-4 space-y-6">
            {isWebAffiliateEnabled() && isMerchandiseEnabled && isMyClubsActive && (
              <MyClubsStoreShelf onOpenMyClubs={() => setIsMyClubsModalOpen(true)} className="mb-4" />
            )}

            {loading.initial ? (
              <FeedLoadingSkeleton isGrouped={false} />
            ) : (
              <HomeHighlightsFeed
                displayedMatches={displayedMatches}
                onPlay={(sel) => {
                  setActiveVideoMatch(sel);
                  playVideo(sel);
                }}
              />
            )}

            <InfiniteScrollSentinel
              sentinelRef={sentinelRef}
              loadingMore={loading.more}
              hasMore={loading.hasMore}
              hasMatches={displayedMatches.length > 0}
              initialLoading={loading.initial}
            />
          </div>
        </>
      )}

      <HomeModalsAndOverlays
        currentMatch={activeVideoMatch || activeMatch}
        isSideSheetOpen={isSideSheetOpen}
        onClosePlayer={() => { setActiveVideoMatch(null); closePlayer(); }}
        matches={matches}
        onSelectMatch={(sel) => { setActiveVideoMatch(sel); playVideo(sel); }}
        isFilterOpen={isFilterOpen}
        onCloseFilter={() => setIsFilterOpen(false)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        availableLeagues={leagues}
        selectedLeagues={selectedLeagues}
        onToggleLeague={(l) => setSelectedLeagues((prev) => prev.includes(l) ? prev.filter((x) => x !== l) : [...prev, l])}
        onResetFilters={() => { setSearchQuery(''); setSelectedLeagues([]); }}
        displayedMatchesCount={displayedMatches.length}
        isMyClubsModalOpen={isMyClubsModalOpen}
        onCloseMyClubs={() => setIsMyClubsModalOpen(false)}
        showEducation={showEducation}
        onCloseEducation={() => setShowEducation(false)}
        activeFilterCount={activeFilterCount}
        onOpenFilter={() => setIsFilterOpen(true)}
      />
    </div>
  );
}
