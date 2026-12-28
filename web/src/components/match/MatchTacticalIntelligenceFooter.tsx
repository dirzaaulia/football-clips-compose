'use client';

import React from 'react';
import { Sparkles, Award } from 'lucide-react';
import { AiTacticalBriefDto, PlayerRatingDto, ShotEventDto, XGRacePointDto, XGSummaryDto, ZoneControlDto } from '@/lib/tactics-client';
import WebPitchXgRaceChart from './WebPitchXgRaceChart';

interface MatchTacticalIntelligenceFooterProps {
  homeTeam: string;
  awayTeam: string;
  homeColor: string;
  awayColor: string;
  xgSummary?: XGSummaryDto | null;
  xgRace?: XGRacePointDto[];
  shotMap?: ShotEventDto[];
  zoneControl?: ZoneControlDto | null;
  playerRatings?: PlayerRatingDto[];
  aiBrief?: AiTacticalBriefDto | null;
}

interface TeamColors {
  home: string;
  away: string;
}

export default function MatchTacticalIntelligenceFooter({
  homeTeam,
  awayTeam,
  homeColor,
  awayColor,
  xgSummary,
  xgRace,
  shotMap,
  zoneControl,
  playerRatings = [],
  aiBrief,
}: MatchTacticalIntelligenceFooterProps) {
  const colors = { home: homeColor, away: awayColor };
  const topPlayers = playerRatings.slice(0, 6);

  return (
    <div className="space-y-3 pt-2 border-t border-white/10 font-tech">
      {xgSummary && <FooterMetricGrid xgSummary={xgSummary} zoneControl={zoneControl} colors={colors} />}
      {(xgRace?.length || shotMap?.length) ? (
        <WebPitchXgRaceChart
          xgRace={xgRace}
          shotMap={shotMap}
          homeColor={homeColor}
          awayColor={awayColor}
          isEstimated={xgSummary?.is_estimated !== false}
        />
      ) : null}
      {topPlayers.length > 0 && (
        <TopPerformersCard players={topPlayers} homeTeam={homeTeam} awayTeam={awayTeam} colors={colors} />
      )}
      {aiBrief && <TacticalBriefCard brief={aiBrief} />}
    </div>
  );
}

interface MetricTileProps {
  label: string;
  home: string | null;
  away: string | null;
  separator: string;
  colors: TeamColors;
}

/** Home-vs-away metric tile; shows N/A when the upstream feed has no value for this metric. */
function FooterMetricTile({ label, home, away, separator, colors }: MetricTileProps) {
  return (
    <div className="rounded-xl bg-[#0A0A0C] border border-white/10 px-3 py-2.5">
      <span className="text-xs uppercase text-white/65 block">{label}</span>
      <span className="font-black text-white">
        {home === null || away === null ? (
          'N/A'
        ) : (
          <>
            <span style={{ color: colors.home }}>{home}</span>
            <span className="text-white/40 mx-1.5">{separator}</span>
            <span style={{ color: colors.away }}>{away}</span>
          </>
        )}
      </span>
    </div>
  );
}

interface MetricGridProps {
  xgSummary: XGSummaryDto;
  zoneControl?: ZoneControlDto | null;
  colors: TeamColors;
}

function FooterMetricGrid({ xgSummary, zoneControl, colors }: MetricGridProps) {
  const zone = zoneControl?.available ? zoneControl : null;
  const pct = (value: number) => `${value.toFixed(0)}%`;
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
      <FooterMetricTile
        label={xgSummary.is_estimated ? 'Est. xG' : 'Expected Goals (xG)'}
        home={xgSummary.home.toFixed(2)}
        away={xgSummary.away.toFixed(2)}
        separator="vs"
        colors={colors}
      />
      <FooterMetricTile
        label="Shots (On Target)"
        home={`${xgSummary.home_shots} (${xgSummary.home_on_target ?? '-'})`}
        away={`${xgSummary.away_shots} (${xgSummary.away_on_target ?? '-'})`}
        separator="-"
        colors={colors}
      />
      <FooterMetricTile
        label="Zone 14 Share"
        home={zone ? pct(zone.zone14_home_pct) : null}
        away={zone ? pct(zone.zone14_away_pct) : null}
        separator="-"
        colors={colors}
      />
      <FooterMetricTile
        label="Final 3rd Field Tilt"
        home={zone ? pct(zone.field_tilt_home_pct) : null}
        away={zone ? pct(100 - zone.field_tilt_home_pct) : null}
        separator="/"
        colors={colors}
      />
    </div>
  );
}

interface TopPerformersProps {
  players: PlayerRatingDto[];
  homeTeam: string;
  awayTeam: string;
  colors: TeamColors;
}

function TopPerformersCard({ players, homeTeam, awayTeam, colors }: TopPerformersProps) {
  return (
    <div className="rounded-xl bg-[#0A0A0C] border border-white/10 p-3 space-y-2">
      <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-white/80">
        <span className="flex items-center gap-1.5">
          <Award className="w-3.5 h-3.5 text-[#DFFF00]" />
          Top Performers (Est.)
        </span>
        <span className="text-xs">
          <span style={{ color: colors.home }}>{homeTeam}</span>
          <span className="text-white/40 mx-1">/</span>
          <span style={{ color: colors.away }}>{awayTeam}</span>
        </span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {players.map((p) => (
          <PerformerRow key={p.id} player={p} sideColor={p.side === 'away' ? colors.away : colors.home} />
        ))}
      </div>
    </div>
  );
}

function ratingBadgeClass(rating: number): string {
  if (rating >= 8.0) return 'bg-[#DFFF00] text-[#0A0A0C]';
  if (rating >= 7.1) return 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
  return 'bg-white/10 text-white/85';
}

function PerformerRow({ player, sideColor }: { player: PlayerRatingDto; sideColor: string }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-lg bg-[#14161B] px-2.5 py-1.5 border border-white/5">
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: sideColor }} />
          <span className="text-xs font-bold text-white truncate">{player.name}</span>
        </div>
        <span className="text-xs text-white/60 block">
          {player.position || 'MF'} · {player.goals}G {player.assists}A · {player.xg.toFixed(2)} Est. xG
        </span>
      </div>
      <span className={`px-2 py-0.5 rounded text-xs font-black shrink-0 ${ratingBadgeClass(player.rating)}`}>
        {player.rating.toFixed(1)}
      </span>
    </div>
  );
}

function TacticalBriefCard({ brief }: { brief: AiTacticalBriefDto }) {
  const keyPoints = (brief.key_points || []).filter((p) => p.trim().length > 0);
  const badgeLabel = brief.source === 'ai_tactical_brief' ? 'Match Analysis' : 'Match Summary';
  return (
    <div className="rounded-2xl bg-[#0D1017] border border-white/10 border-l-2 border-l-[#DFFF00] p-4 sm:p-5 space-y-3.5">
      <div className="space-y-1.5">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#DFFF00]/10 border border-[#DFFF00]/25 text-xs font-tech font-bold uppercase tracking-wider text-[#DFFF00]">
          <Sparkles className="w-3.5 h-3.5" />
          {badgeLabel}
        </span>
        <h4 className="font-scoreboard text-xl sm:text-2xl tracking-wide text-white leading-snug">
          {brief.headline}
        </h4>
      </div>
      <p className="font-sans text-sm text-white/80 leading-relaxed max-w-3xl">
        {brief.summary}
      </p>
      {keyPoints.length > 0 && (
        <ul className="rounded-xl bg-[#141821] border border-white/5 p-3.5 space-y-2">
          {keyPoints.map((point, idx) => (
            <li key={idx} className="flex items-start gap-2.5 font-sans text-xs sm:text-sm text-white/85 leading-snug">
              <span className="w-1.5 h-1.5 rounded-full bg-[#DFFF00] shrink-0 mt-1.5" aria-hidden="true" />
              <span>{point}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
