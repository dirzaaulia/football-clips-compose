'use client';

import React from 'react';
import { Sparkles, Award } from 'lucide-react';
import { AiTacticalBriefDto, PlayerRatingDto, XGSummaryDto, ZoneControlDto } from '@/lib/tactics-client';

interface MatchTacticalIntelligenceFooterProps {
  homeTeam: string;
  awayTeam: string;
  homeColor: string;
  awayColor: string;
  xgSummary?: XGSummaryDto | null;
  zoneControl?: ZoneControlDto | null;
  playerRatings?: PlayerRatingDto[];
  aiBrief?: AiTacticalBriefDto | null;
}

export default function MatchTacticalIntelligenceFooter({
  homeTeam,
  awayTeam,
  homeColor,
  awayColor,
  xgSummary,
  zoneControl,
  playerRatings = [],
  aiBrief,
}: MatchTacticalIntelligenceFooterProps) {
  const topPlayers = playerRatings.slice(0, 6);

  return (
    <div className="space-y-3 pt-2 border-t border-white/10 font-tech">
      {xgSummary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div className="rounded-xl bg-[#0A0A0C] border border-white/10 px-3 py-2.5">
            <span className="text-xs uppercase text-white/65 block">
              {xgSummary.is_estimated ? 'Est. xG' : 'Expected Goals (xG)'}
            </span>
            <span className="font-black text-white">
              <span style={{ color: homeColor }}>{xgSummary.home.toFixed(2)}</span>
              <span className="text-white/40 mx-1.5">vs</span>
              <span style={{ color: awayColor }}>{xgSummary.away.toFixed(2)}</span>
            </span>
          </div>
          <div className="rounded-xl bg-[#0A0A0C] border border-white/10 px-3 py-2.5">
            <span className="text-xs uppercase text-white/65 block">Shots (On Target)</span>
            <span className="font-black text-white">
              <span style={{ color: homeColor }}>{xgSummary.home_shots} ({xgSummary.home_on_target ?? '-'})</span>
              <span className="text-white/40 mx-1.5">-</span>
              <span style={{ color: awayColor }}>{xgSummary.away_shots} ({xgSummary.away_on_target ?? '-'})</span>
            </span>
          </div>
          <div className="rounded-xl bg-[#0A0A0C] border border-white/10 px-3 py-2.5">
            <span className="text-xs uppercase text-white/65 block">Zone 14 Share</span>
            <span className="font-black text-white">
              {zoneControl?.available ? (
                <>
                  <span style={{ color: homeColor }}>{zoneControl.zone14_home_pct.toFixed(0)}%</span>
                  <span className="text-white/40 mx-1.5">-</span>
                  <span style={{ color: awayColor }}>{zoneControl.zone14_away_pct.toFixed(0)}%</span>
                </>
              ) : (
                'N/A'
              )}
            </span>
          </div>
          <div className="rounded-xl bg-[#0A0A0C] border border-white/10 px-3 py-2.5">
            <span className="text-xs uppercase text-white/65 block">Final 3rd Field Tilt</span>
            <span className="font-black text-white">
              {zoneControl?.available ? (
                <>
                  <span style={{ color: homeColor }}>{zoneControl.field_tilt_home_pct.toFixed(0)}%</span>
                  <span className="text-white/40 mx-1.5">/</span>
                  <span style={{ color: awayColor }}>{(100 - zoneControl.field_tilt_home_pct).toFixed(0)}%</span>
                </>
              ) : (
                'N/A'
              )}
            </span>
          </div>
        </div>
      )}

      {topPlayers.length > 0 && (
        <div className="rounded-xl bg-[#0A0A0C] border border-white/10 p-3 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-white/80">
            <span className="flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-[#DFFF00]" />
              Top Performers
            </span>
            <span className="text-xs">
              <span style={{ color: homeColor }}>{homeTeam}</span>
              <span className="text-white/40 mx-1">/</span>
              <span style={{ color: awayColor }}>{awayTeam}</span>
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {topPlayers.map((p) => {
              const badgeClass =
                p.rating >= 8.0
                  ? 'bg-[#DFFF00] text-[#0A0A0C]'
                  : p.rating >= 7.1
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  : 'bg-white/10 text-white/85';
              return (
                <div key={p.id} className="flex items-center justify-between gap-2 rounded-lg bg-[#14161B] px-2.5 py-1.5 border border-white/5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: p.side === 'away' ? awayColor : homeColor }}
                      />
                      <span className="text-xs font-bold text-white truncate">{p.name}</span>
                    </div>
                    <span className="text-[10px] text-white/45 block">
                      {p.position || 'MF'} · {p.goals}G {p.assists}A · {p.xg.toFixed(2)} xG
                    </span>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-xs font-black shrink-0 ${badgeClass}`}>
                    {p.rating.toFixed(1)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {aiBrief && (
        <div className="rounded-xl bg-[#0D1017] border border-[#DFFF00]/20 p-3.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#DFFF00]">
              <Sparkles className="w-3.5 h-3.5" />
              {aiBrief.headline}
            </span>
            <span className="text-[10px] uppercase tracking-wider text-white/40">
              {aiBrief.source === 'ai_tactical_brief' ? 'AI Grounded Brief' : 'Telemetry Brief'}
            </span>
          </div>
          <p className="text-xs text-white/75 leading-relaxed">{aiBrief.summary}</p>
        </div>
      )}
    </div>
  );
}
