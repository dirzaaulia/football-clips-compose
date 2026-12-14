'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Minimize2, Eye, ExternalLink } from 'lucide-react';
import { MatchRecord } from '@/lib/database';
import ModalSideSheet from '@/components/common/ModalSideSheet';
import { useSpoilerFree } from '@/hooks/useSpoilerFree';
import { useVideoPlayer } from '@/hooks/useVideoPlayer';
import { useUserRegion } from '@/hooks/useUserRegion';
import PlayerVideoFrame from './PlayerVideoFrame';
import MatchCentreHero from './MatchCentreHero';
import MatchTacticalBoxscore from '@/components/match/MatchTacticalBoxscore';
import MatchDayGearSection from '@/components/affiliate/MatchDayGearSection';
import PlayerRelatedHighlights from './PlayerRelatedHighlights';
import GlassLogoBadge from '@/components/common/GlassLogoBadge';
import { isWebAffiliateEnabled } from '@/lib/affiliate/amazon';
import { useVideoPlayerSheetState } from './useVideoPlayerSheetState';

interface VideoPlayerSideSheetProps {
  match: MatchRecord | null;
  isOpen: boolean;
  onClose: () => void;
  relatedMatches?: MatchRecord[];
  onSelectMatch?: (match: MatchRecord) => void;
}

export default function VideoPlayerSideSheet({
  match,
  isOpen,
  onClose,
  relatedMatches = [],
  onSelectMatch,
}: VideoPlayerSideSheetProps) {
  const { isSpoilerFree } = useSpoilerFree();
  const { minimize } = useVideoPlayer();
  const { country } = useUserRegion();
  const [isScoreRevealed, setIsScoreRevealed] = useState(false);

  const {
    enrichedMatch,
    activeVideoId,
    hasSwitchedToBackup,
    errorState,
    retryNonce,
    isLoading,
    handleRetry,
    handleIframeLoad,
  } = useVideoPlayerSheetState(match, isOpen, country);

  if (!match) return null;

  const currentMatch = enrichedMatch || match;
  const homeName = match.home_team_name || match.home_team || 'Home';
  const awayName = match.away_team_name || match.away_team || 'Away';
  const isFinished = currentMatch.status === 'FINISHED' || currentMatch.status === 'AWARDED';
  const isHidden = isSpoilerFree && !isScoreRevealed && isFinished;
  const hasVideo = Boolean(activeVideoId);

  return (
    <ModalSideSheet
      isOpen={isOpen}
      onClose={onClose}
      title={`${homeName} vs ${awayName}`}
      widthClass="w-full sm:max-w-[620px]"
      headerAction={<SheetHeaderActions matchId={currentMatch.id} hasVideo={hasVideo} onClose={onClose} onMinimize={minimize} />}
    >
      <div className="space-y-5 pb-8">
        {hasVideo ? (
          <div className="space-y-4">
            <PlayerVideoFrame
              activeVideoId={activeVideoId}
              homeName={homeName}
              awayName={awayName}
              country={country}
              errorState={errorState}
              retryNonce={retryNonce}
              onRetry={handleRetry}
              hasSwitchedToBackup={hasSwitchedToBackup}
              isLoading={isLoading}
              onIframeLoad={handleIframeLoad}
            />

            <div className="bg-[#101418] border border-[#334155]/70 rounded-2xl p-3.5 flex items-center justify-between gap-3 shadow-md">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                {currentMatch.home_team_crest && (
                  <GlassLogoBadge
                    src={currentMatch.home_team_crest}
                    alt={homeName}
                    size={26}
                    imageClassName="object-contain p-0.5"
                  />
                )}
                <span className="font-extrabold text-xs text-white line-clamp-2 leading-tight">{homeName}</span>
              </div>

              {isHidden ? (
                <button
                  onClick={() => setIsScoreRevealed(true)}
                  className="flex items-center gap-1 px-3 py-1 bg-[#181C20] border border-[#7098F8]/40 hover:border-[#7098F8] rounded-xl text-xs font-bold text-[#4FC3F7] cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Reveal</span>
                </button>
              ) : (
                <div
                  onClick={() => isSpoilerFree && setIsScoreRevealed(false)}
                  className={`px-3 py-1 bg-[#181C20] border border-[#7098F8]/40 rounded-xl text-xs font-black text-white ${
                    isSpoilerFree ? 'cursor-pointer hover:border-[#7098F8]' : ''
                  }`}
                >
                  {currentMatch.home_score ?? 0} - {currentMatch.away_score ?? 0}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 flex-1 min-w-0 text-right">
                <span className="font-extrabold text-xs text-white line-clamp-2 leading-tight">{awayName}</span>
                {currentMatch.away_team_crest && (
                  <GlassLogoBadge
                    src={currentMatch.away_team_crest}
                    alt={awayName}
                    size={26}
                    imageClassName="object-contain p-0.5"
                  />
                )}
              </div>
            </div>
          </div>
        ) : (
          <MatchCentreHero
            match={currentMatch}
            homeName={homeName}
            awayName={awayName}
            isSpoilerFree={isSpoilerFree}
            isScoreRevealed={isScoreRevealed}
            onRevealScore={() => setIsScoreRevealed(true)}
            onHideScore={() => setIsScoreRevealed(false)}
          />
        )}

        {isWebAffiliateEnabled() && (
          <MatchDayGearSection
            homeName={homeName}
            homeCrest={currentMatch.home_team_crest}
            awayName={awayName}
            awayCrest={currentMatch.away_team_crest}
          />
        )}

        <MatchTacticalBoxscore match={currentMatch} />

        <PlayerRelatedHighlights
          relatedMatches={relatedMatches}
          onSelectMatch={onSelectMatch}
        />
      </div>
    </ModalSideSheet>
  );
}

interface SheetHeaderActionsProps {
  matchId: string | number;
  hasVideo: boolean;
  onClose: () => void;
  onMinimize: () => void;
}

function SheetHeaderActions({ matchId, hasVideo, onClose, onMinimize }: SheetHeaderActionsProps) {
  return (
    <div className="flex items-center gap-1">
      <Link
        href={`/match/${matchId}`}
        onClick={onClose}
        className="p-2 text-[#94A3B8] hover:text-white hover:bg-[#1E2227] rounded-xl transition-colors cursor-pointer"
        title="Open Dedicated Match Centre"
      >
        <ExternalLink className="w-4 h-4 text-[#7098F8]" />
      </Link>
      {hasVideo && (
        <button
          onClick={onMinimize}
          className="p-2 text-[#94A3B8] hover:text-white hover:bg-[#1E2227] rounded-xl transition-colors cursor-pointer"
          title="Minimize to Picture-in-Picture"
        >
          <Minimize2 className="w-4 h-4 text-[#7098F8]" />
        </button>
      )}
    </div>
  );
}
