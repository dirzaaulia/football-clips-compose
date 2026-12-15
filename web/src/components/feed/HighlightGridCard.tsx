'use client';

import React, { useState, useMemo } from 'react';
import Image from 'next/image';
import { toDarkThemeLogo } from '@/lib/theme-logo';
import { useRouter } from 'next/navigation';
import { Play, Bookmark, BookmarkCheck, Share2, Eye, EyeOff, Trophy } from 'lucide-react';
import { MatchRecord } from '@/lib/database';
import { useSpoilerFree } from '@/hooks/useSpoilerFree';
import { getCompetitionMeta } from '@/lib/competitions';

interface HighlightGridCardProps {
  match: MatchRecord;
  onPlay?: (match: MatchRecord) => void;
  className?: string;
}

function formatMatchKickoff(utcDate?: string): string {
  if (!utcDate) return 'FT';
  try {
    const dt = new Date(utcDate);
    const timeStr = dt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });
    const dateStr = dt.toLocaleDateString('en-GB', { month: 'short', day: 'numeric', timeZone: 'UTC' });
    return `${dateStr} • ${timeStr}`;
  } catch {
    return 'FT';
  }
}

export default function HighlightGridCard({
  match,
  className = '',
}: HighlightGridCardProps) {
  const router = useRouter();
  const { isSpoilerFree } = useSpoilerFree();
  const [isRevealed, setIsRevealed] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [copied, setCopied] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);

  const homeName = match.home_team_name || match.home_team || 'Home';
  const awayName = match.away_team_name || match.away_team || 'Away';
  const videoId = match.highlight_video_id || match.external_video_id;
  const thumbUrl = videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null;

  const isHidden = isSpoilerFree && !isRevealed;
  const hasScores = match.home_score !== null && match.away_score !== null;
  const kickoffFormatted = useMemo(() => formatMatchKickoff(match.utc_date), [match.utc_date]);
  const compMeta = useMemo(
    () => getCompetitionMeta(match.competition_id, match.competition_name),
    [match.competition_id, match.competition_name],
  );

  const handleCardClick = () => router.push(`/match/${match.id}`);
  const handleToggleReveal = (e: React.MouseEvent) => { e.stopPropagation(); setIsRevealed((p) => !p); };
  const handleBookmark = (e: React.MouseEvent) => { e.stopPropagation(); setIsBookmarked((p) => !p); };
  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation();
    const url = typeof window !== 'undefined' ? `${window.location.origin}/match/${match.id}` : '';
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div
      onClick={handleCardClick}
      className={`group flex flex-col bg-[#121316] rounded-2xl overflow-hidden border border-white/10 hover:border-[#DFFF00]/40 transition-all duration-300 hover:shadow-[0_8px_24px_rgba(0,0,0,0.6)] hover:-translate-y-1 cursor-pointer select-none ${className}`}
    >
      {/* 16:9 Media Aspect Container */}
      <div className="relative w-full aspect-video overflow-hidden bg-[#0A0A0C]">
        {!imageLoaded && (
          <div className="absolute inset-0 bg-gradient-to-r from-white/5 via-white/10 to-white/5 animate-pulse" />
        )}

        {thumbUrl ? (
          <Image
            src={thumbUrl}
            alt={`${homeName} vs ${awayName}`}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            onLoad={() => setImageLoaded(true)}
            className={`object-cover group-hover:scale-105 transition-all duration-500 ${
              isHidden ? 'blur-xl scale-110 opacity-50' : 'opacity-90'
            }`}
            unoptimized
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#121316] via-[#1A1C22] to-[#0A0A0C] flex items-center justify-center">
            <div className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
              <Play className="w-5 h-5 text-[#DFFF00]" />
            </div>
          </div>
        )}

        {/* Dual Vignette Scrim */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#121316] via-transparent to-black/30" />

        {/* Top-Right: LIVE Indicator only when live (Clean DAZN/YouTube Thumbnail) */}
        {match.status === 'IN_PLAY' && (
          <div className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-black/85 backdrop-blur-md font-tech text-xs text-[#DFFF00] font-mono font-bold border border-[#DFFF00]/40 shadow-sm flex items-center gap-1.5 z-10 pointer-events-none">
            <span className="w-1.5 h-1.5 rounded-full bg-[#DFFF00] animate-pulse" />
            <span>LIVE</span>
          </div>
        )}

        {/* Center: High Voltage Kinetic Play Glyph */}
        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          <div className="w-12 h-12 rounded-full bg-[#DFFF00] flex items-center justify-center text-[#0A0A0C] shadow-[0_0_20px_rgba(223,255,0,0.7)] transform scale-90 group-hover:scale-100 transition-transform">
            <Play className="w-5 h-5 ml-0.5 fill-[#0A0A0C]" />
          </div>
        </div>

        {/* Bottom Bar: Frosted Glass Score Pill */}
        {hasScores && (
          <div className="absolute bottom-2.5 right-2.5">
            <div
              onClick={handleToggleReveal}
              className={`px-3.5 py-1.5 rounded-full font-tech text-xs sm:text-sm font-black transition-all cursor-pointer backdrop-blur-md ${
                isHidden
                  ? 'bg-black/90 text-[#DFFF00] filter blur-sm hover:blur-none border border-[#DFFF00]/40'
                  : 'bg-black/85 text-[#DFFF00] border border-white/15'
              }`}
              title={isHidden ? 'Click to reveal score' : 'Click to hide score'}
            >
              <div className="flex items-center gap-1.5">
                <span>
                  {match.home_score} - {match.away_score}
                </span>
                {isHidden ? (
                  <Eye className="w-3.5 h-3.5 text-[#DFFF00]" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5 text-white/50 ml-0.5" />
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Card Info Body */}
      <div className="p-4 flex flex-col flex-1 justify-between gap-3">
        <div className="space-y-2.5">
          {/* Dedicated Zero-Truncation Competition & Kickoff Metadata Row */}
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 pb-2.5 border-b border-white/10">
            <div className="flex items-center gap-2 min-w-0">
              {compMeta.logo ? (
                <div className="relative w-4 h-4 shrink-0">
                  <Image
                    src={compMeta.logo}
                    alt={compMeta.name}
                    fill
                    className="object-contain"
                    unoptimized
                  />
                </div>
              ) : (
                <Trophy className="w-4 h-4 text-[#DFFF00] shrink-0" />
              )}
              <span className="font-tech text-xs text-[#DFFF00] uppercase tracking-wider font-bold leading-snug">
                {compMeta.name}
              </span>
            </div>

            <span suppressHydrationWarning className="text-xs font-mono font-bold text-white/75 whitespace-nowrap">
              {match.status === 'IN_PLAY' ? 'LIVE NOW' : kickoffFormatted}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {match.home_team_crest ? (
              <div className="relative w-6 h-6 shrink-0">
                <Image
                  src={toDarkThemeLogo(match.home_team_crest)}
                  alt={homeName}
                  fill
                  className="object-contain"
                  unoptimized
                />
              </div>
            ) : null}
            <span className="font-extrabold text-sm sm:text-base text-white group-hover:text-[#DFFF00] transition-colors leading-snug">
              {homeName}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {match.away_team_crest ? (
              <div className="relative w-6 h-6 shrink-0">
                <Image
                  src={toDarkThemeLogo(match.away_team_crest)}
                  alt={awayName}
                  fill
                  className="object-contain"
                  unoptimized
                />
              </div>
            ) : null}
            <span className="font-extrabold text-sm sm:text-base text-white group-hover:text-[#DFFF00] transition-colors leading-snug">
              {awayName}
            </span>
          </div>
        </div>

        {match.recap_analysis && (
          <p className="text-xs font-tech text-white/85 line-clamp-2 leading-relaxed">
            {match.recap_analysis}
          </p>
        )}

        {/* Card Footer: Match Centre Link & Actions */}
        <div className="flex items-center justify-between text-white/70 font-tech text-xs sm:text-sm pt-2.5 border-t border-white/10">
          <span className="text-[#DFFF00] font-black group-hover:underline">
            Match Centre &rarr;
          </span>

          <div className="flex items-center gap-2">
            {copied ? (
              <span className="text-xs text-[#DFFF00] font-bold">Copied!</span>
            ) : null}

            <button
              onClick={handleBookmark}
              className="p-1 hover:text-[#DFFF00] transition-colors cursor-pointer"
              title={isBookmarked ? 'Remove Bookmark' : 'Bookmark Match'}
            >
              {isBookmarked ? (
                <BookmarkCheck className="w-4 h-4 text-[#DFFF00]" />
              ) : (
                <Bookmark className="w-4 h-4" />
              )}
            </button>

            <button
              onClick={handleShare}
              className="p-1 hover:text-[#DFFF00] transition-colors cursor-pointer"
              title="Share Highlight"
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
