'use client';

import React from 'react';
import Link from 'next/link';
import { AlertCircle } from 'lucide-react';
import { MatchRecord } from '@/lib/database';
import AdSenseBanner from '@/components/ads/AdSenseBanner';
import MatchBroadcasterAffiliateCard from '@/components/affiliate/MatchBroadcasterAffiliateCard';
import MatchSidebar from '@/components/match/MatchSidebar';
import MatchTitleRaceCard from '@/components/match/MatchTitleRaceCard';
import MatchProUpsellCard from '@/components/match/MatchProUpsellCard';
import { isWebAffiliateEnabled } from '@/lib/affiliate/amazon';
import { trackMatchClick, trackMatchView, trackScreenView } from '@/lib/analytics';

export function buildToolsHref(match: MatchRecord, homeName: string, awayName: string): string {
  const query = new URLSearchParams({
    tab: 'h2h',
    matchId: String(match.id || ''),
    home: homeName,
    away: awayName,
    comp: match.competition_id || 'PL',
  });
  return `/tools?${query.toString()}`;
}

interface SideColumnProps {
  match: MatchRecord;
  compName: string;
  homeName: string;
  awayName: string;
  related: { highlights: MatchRecord[]; fixtures: MatchRecord[] };
  showMatchAds: boolean;
}

export function MatchDetailSideColumn({ match, compName, homeName, awayName, related, showMatchAds }: SideColumnProps) {
  return (
    <div className="lg:col-span-4 space-y-4">
      {isWebAffiliateEnabled() && (
        <div className="hidden lg:block">
          <MatchBroadcasterAffiliateCard competitionId={match.competition_id} competitionName={compName} />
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
  );
}

export function MatchNotFoundState() {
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

export function trackMatchDetailVisit(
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
