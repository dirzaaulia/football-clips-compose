'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Play, BookmarkPlus, BarChart3, Flame, Eye, EyeOff } from 'lucide-react';
import { MatchRecord } from '@/lib/database';
import { useSpoilerFree } from '@/hooks/useSpoilerFree';
import { useProStatus } from '@/hooks/useProStatus';
import { arrangeExcitementSlides, ExcitementSlide } from '@/lib/excitementRanking';
import HeroSponsoredSlide from './HeroSponsoredSlide';
import { HeroNavArrows, HeroSlideDots } from './HeroBillboardNav';

import { resolveCardVideoId } from '@/lib/playback-video';
import { useUserRegion } from '@/hooks/useUserRegion';
interface HeroBillboardProps {
  matches?: MatchRecord[];
  match?: MatchRecord | null;
  onPlay: (match: MatchRecord) => void;
  isLoading?: boolean;
}

export default function HeroBillboard({
  matches = [],
  match,
  onPlay,
  isLoading = false,
}: HeroBillboardProps) {
  void onPlay;
  const { isSpoilerFree } = useSpoilerFree();
  const { country } = useUserRegion();
  const hasPro = useProStatus();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isRevealed, setIsRevealed] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [thumbFallback, setThumbFallback] = useState(false);

  const candidateMatches = useMemo(() => {
    if (matches.length > 0) return matches;
    return match ? [match] : [];
  }, [matches, match]);

  const slides: ExcitementSlide[] = useMemo(
    () => arrangeExcitementSlides(candidateMatches, hasPro, isSpoilerFree),
    [candidateMatches, hasPro, isSpoilerFree],
  );

  useEffect(() => {
    if (slides.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % slides.length);
      setIsRevealed(false);
      setImgLoaded(false);
      setThumbFallback(false);
    }, 6500);
    return () => clearInterval(interval);
  }, [slides.length]);

  if (isLoading) {
    return (
      <div className="relative w-full h-[75vh] sm:h-[80vh] lg:h-[88vh] min-h-[580px] lg:min-h-[660px] bg-[#0A0A0C] p-6 sm:p-12 lg:p-16 flex flex-col justify-end animate-pulse select-none overflow-hidden">
        <div className="space-y-4 max-w-2xl pb-4">
          <div className="h-6 w-36 rounded-full bg-[#DFFF00]/25" />
          <div className="h-12 sm:h-16 w-3/4 rounded-xl bg-white/20" />
          <div className="h-4 w-1/2 rounded bg-white/10" />
          <div className="flex items-center gap-3 pt-3">
            <div className="h-12 w-44 rounded-xl bg-[#DFFF00]/25 border border-[#DFFF00]/30" />
            <div className="h-12 w-36 rounded-xl bg-white/5 border border-white/10" />
          </div>
        </div>
      </div>
    );
  }

  if (slides.length === 0) {
    return null;
  }

  const activeSlide = slides[currentIndex] || slides[0];
  const stepSlide = (delta: number) => {
    setCurrentIndex((prev) => (prev + delta + slides.length) % slides.length);
    setIsRevealed(false);
    setImgLoaded(false);
    setThumbFallback(false);
  };

  if (activeSlide.type === 'ad') {
    return (
      <section className="relative w-full overflow-hidden bg-[#0A0A0C] select-none shadow-2xl group">
        <HeroSponsoredSlide />
        {slides.length > 1 && (
          <>
            <HeroNavArrows onPrev={() => stepSlide(-1)} onNext={() => stepSlide(1)} />
            <HeroSlideDots
              count={slides.length}
              currentIndex={currentIndex}
              onSelect={setCurrentIndex}
              className="absolute bottom-6 left-6 sm:left-10 lg:left-14 z-30 flex items-center gap-2"
            />
          </>
        )}
      </section>
    );
  }

  const currentMatch = activeSlide.match;
  const homeName = currentMatch.home_team_name || currentMatch.home_team;
  const awayName = currentMatch.away_team_name || currentMatch.away_team;
  const videoId = resolveCardVideoId(currentMatch, country);
  const thumbUrl = videoId
    ? `https://i.ytimg.com/vi/${videoId}/${thumbFallback ? 'hqdefault' : 'maxresdefault'}.jpg`
    : null;
  const isHidden = isSpoilerFree && !isRevealed;
  const hasScores = currentMatch.home_score !== null && currentMatch.away_score !== null;

  return (
    <section className="relative w-full overflow-hidden bg-[#0A0A0C] select-none shadow-2xl group">
      <div className="relative w-full h-[75vh] sm:h-[80vh] lg:h-[88vh] min-h-[580px] lg:min-h-[660px] flex flex-col justify-end">
        {!imgLoaded && thumbUrl && (
          <div className="absolute inset-0 bg-gradient-to-r from-white/5 via-white/10 to-white/5 animate-pulse z-0" />
        )}

        <div className="absolute inset-0 z-0">
          {thumbUrl ? (
            <Image
              src={thumbUrl}
              alt={`${homeName} vs ${awayName}`}
              fill
              priority
              onLoad={() => setImgLoaded(true)}
              onError={() => {
                if (!thumbFallback) {
                  setThumbFallback(true);
                } else {
                  setImgLoaded(true);
                }
              }}
              className={`object-cover object-center scale-100 group-hover:scale-[1.02] transition-transform duration-1000 ease-out ${
                isHidden ? 'blur-2xl scale-110 opacity-30' : 'opacity-70'
              }`}
              unoptimized
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-tr from-[#0A0A0C] via-[#121316] to-[#1A1C22]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0C] via-[#0A0A0C]/90 via-[#0A0A0C]/40 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0A0A0C]/95 via-[#0A0A0C]/75 to-transparent w-full lg:w-3/5" />
          <div className="absolute top-0 left-0 right-0 h-28 bg-gradient-to-b from-[#0A0A0C]/80 to-transparent" />
        </div>

        {slides.length > 1 && (
          <HeroNavArrows
            onPrev={() => stepSlide(-1)}
            onNext={() => stepSlide(1)}
            prevTitle="Previous Match"
            nextTitle="Next Match"
          />
        )}

        <div className="relative z-10 p-6 sm:p-10 lg:p-14 max-w-4xl space-y-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DFFF00] text-[#0A0A0C] font-tech text-xs font-black uppercase tracking-wider shadow-[0_0_15px_rgba(223,255,0,0.4)]">
              <Flame className="w-3.5 h-3.5 fill-[#0A0A0C]" />
              <span>{activeSlide.tag}</span>
            </span>

            <span className="px-3 py-1 rounded-full bg-[#121316]/75 backdrop-blur-sm border border-white/10 font-tech text-xs text-white/90 uppercase tracking-wider font-mono">
              {currentMatch.competition_name}
              {currentMatch.matchday ? ` • Matchday ${currentMatch.matchday}` : ''}
            </span>

            {hasScores && (
              <button
                onClick={() => setIsRevealed((prev) => !prev)}
                className={`px-3 py-1 rounded-full font-tech text-xs font-bold transition-all backdrop-blur-sm flex items-center gap-1.5 cursor-pointer ${
                  isHidden
                    ? 'bg-[#121316]/80 text-[#DFFF00] filter blur-[3px] hover:blur-none border border-[#DFFF00]/40'
                    : 'bg-[#121316]/75 text-[#DFFF00] border border-white/10'
                }`}
                title={isHidden ? 'Click to reveal score' : 'Click to hide score'}
              >
                <span>{currentMatch.home_score} - {currentMatch.away_score}</span>
                {isHidden ? <Eye className="w-3.5 h-3.5 text-[#DFFF00]" /> : <EyeOff className="w-3 h-3 text-white/40" />}
              </button>
            )}
          </div>

          <h2 className="font-scoreboard text-4xl sm:text-6xl lg:text-7xl uppercase text-white tracking-wide leading-none drop-shadow-xl">
            <span>{homeName}</span>
            <span className="text-[#DFFF00] mx-3 lowercase text-2xl sm:text-4xl lg:text-5xl font-mono">vs</span>
            <span>{awayName}</span>
          </h2>

          <p className="font-tech text-xs sm:text-sm text-white/80 line-clamp-2 max-w-2xl leading-relaxed">
            {currentMatch.recap_analysis ||
              `${homeName} vs ${awayName} in ${currentMatch.competition_name}.`}
          </p>

          <div className="flex flex-wrap items-center gap-3 sm:gap-4 pt-2">
            <Link
              href={`/match/${currentMatch.id}`}
              className="px-7 sm:px-9 py-3.5 rounded-xl bg-[#DFFF00] hover:bg-[#cbe800] text-[#0A0A0C] font-tech text-xs sm:text-sm font-black uppercase tracking-wider flex items-center gap-2 shadow-[0_0_20px_rgba(223,255,0,0.5)] transition-all hover:scale-105 active:scale-95 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-[#0A0A0C]" />
              <span>Play Highlights</span>
            </Link>

            <Link
              href={`/match/${currentMatch.id}#telemetry`}
              className="px-5 sm:px-6 py-3.5 rounded-xl bg-[#1A1C22]/90 hover:bg-[#252830] text-white border border-white/10 hover:border-[#DFFF00]/50 font-tech text-xs sm:text-sm font-bold uppercase tracking-wider flex items-center gap-2 backdrop-blur-md transition-all cursor-pointer"
            >
              <BarChart3 className="w-4 h-4 text-[#38BDF8]" />
              <span>Match Centre &amp; Stats</span>
            </Link>

            <button
              onClick={() => {
                if (typeof window !== 'undefined') {
                  navigator.clipboard?.writeText(`${window.location.origin}/match/${currentMatch.id}`);
                }
              }}
              className="p-3.5 rounded-xl bg-[#1A1C22]/80 hover:bg-[#252830] text-white/80 hover:text-white border border-white/10 backdrop-blur-md transition-all cursor-pointer"
              title="Copy Match Link"
            >
              <BookmarkPlus className="w-4 h-4" />
            </button>
          </div>

          {slides.length > 1 && (
            <HeroSlideDots count={slides.length} currentIndex={currentIndex} onSelect={setCurrentIndex} />
          )}
        </div>
      </div>
    </section>
  );
}
