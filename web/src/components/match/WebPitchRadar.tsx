'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Crosshair, Maximize2, Minimize2, X } from 'lucide-react';
import { MatchFormations } from '@/lib/database';
import { MatchTacticsResponse } from '@/lib/tactics-client';
import WebPitchRadarCanvas from './WebPitchRadarCanvas';
import WebPitchRadarControls, { PitchViewMode, ShotFilterType } from './WebPitchRadarControls';
import WebPitchTimelineScrubber from './WebPitchTimelineScrubber';
import MatchTacticalIntelligenceFooter from './MatchTacticalIntelligenceFooter';
import { formatTierLabel, mergeTacticsShotPlays, resolvePitchMomentum } from './WebPitchTacticsHelper';
import { ensureLegibleHex } from '@/lib/colors';

export type { PitchViewMode } from './WebPitchRadarControls';

export interface WebPitchPlay {
  id: string;
  clock: string;
  type: string;
  type_text: string;
  text: string;
  player?: string;
  assist?: string;
  team_name?: string;
  side?: 'home' | 'away';
  x_percent: number;
  y_percent: number;
  target_x?: number | null;
  target_y?: number | null;
  goal_position_y?: number | null;
  period?: number | string;
  seconds?: number | null;
  xg?: number;
}

interface WebPitchRadarProps {
  plays: WebPitchPlay[];
  homeTeam: string;
  awayTeam: string;
  isLive?: boolean;
  homeColor?: string | null;
  awayColor?: string | null;
  formations?: MatchFormations | null;
  tactics?: MatchTacticsResponse | null;
  timelineMinute?: number;
  onTimelineMinuteChange?: (minute: number) => void;
}

export default function WebPitchRadar({
  plays,
  homeTeam,
  awayTeam,
  homeColor,
  awayColor,
  formations,
  tactics,
  timelineMinute: controlledMinute,
  onTimelineMinuteChange,
}: WebPitchRadarProps) {
  const hasShots = Boolean(tactics?.shot_map?.length);
  const hasLineups = Boolean(formations?.home?.starters?.length || formations?.away?.starters?.length);
  const [viewMode, setViewMode] = useState<PitchViewMode>(hasShots ? 'SHOTS' : hasLineups ? 'FORMATIONS' : 'SHOTS');
  const [passNetworkSide, setPassNetworkSide] = useState<'home' | 'away'>('home');
  const [selectedPlay, setSelectedPlay] = useState<WebPitchPlay | null>(null);
  const [selectedPlayerName, setSelectedPlayerName] = useState<string | null>(null);
  const [heatmapTeam, setHeatmapTeam] = useState<'ALL' | 'HOME' | 'AWAY'>('ALL');
  const [shotFilter, setShotFilter] = useState<ShotFilterType>('ALL');
  const [isHalfPitch, setIsHalfPitch] = useState(false);
  const [internalMinute, setInternalMinute] = useState(120);
  const [isPlayingTimeline, setIsPlayingTimeline] = useState(false);

  const timelineMinute = controlledMinute ?? internalMinute;
  const setMinuteValue = (next: number) => {
    setInternalMinute(next);
    onTimelineMinuteChange?.(next);
  };

  const hColor = ensureLegibleHex(homeColor, '#DFFF00');
  const aColor = ensureLegibleHex(awayColor, '#38BDF8');
  const mergedPlays = useMemo(() => mergeTacticsShotPlays(plays, tactics), [plays, tactics]);
  const momentum = useMemo(() => resolvePitchMomentum(mergedPlays, tactics), [mergedPlays, tactics]);

  const shotPlays = useMemo(() => {
    return mergedPlays.filter((p) => {
      const t = (p.type_text || p.type || '').toLowerCase();
      const isGoal = t.includes('goal');
      if (!t.includes('shot') && !isGoal && !t.includes('attempt')) return false;
      const m = p.clock.match(/(\d+)/);
      if ((m ? parseInt(m[1], 10) : 0) > timelineMinute) return false;
      if (shotFilter === 'GOALS') return isGoal;
      const tName = (p.team_name || '').toLowerCase();
      if (shotFilter === 'HOME') return p.side === 'home' || tName.includes(homeTeam.toLowerCase());
      if (shotFilter === 'AWAY') return p.side === 'away' || tName.includes(awayTeam.toLowerCase());
      return true;
    });
  }, [mergedPlays, timelineMinute, shotFilter, homeTeam, awayTeam]);

  const activePassNode = useMemo(() => {
    if (viewMode !== 'PASSES' || !selectedPlayerName) return null;
    const net = passNetworkSide === 'home' ? tactics?.pass_network?.home : tactics?.pass_network?.away;
    const node = net?.nodes.find((n) => n.name.toLowerCase().includes(selectedPlayerName.toLowerCase()));
    if (!node) return null;
    const rating = tactics?.player_ratings?.find((r) => r.name.toLowerCase().includes(node.name.toLowerCase()))?.rating;
    return { node, rating };
  }, [viewMode, selectedPlayerName, passNetworkSide, tactics?.pass_network, tactics?.player_ratings]);

  const handleMinuteChange = (minute: number) => {
    setMinuteValue(minute);
    const m = selectedPlay?.clock.match(/(\d+)/);
    if (selectedPlay && (m ? parseInt(m[1], 10) : 0) > minute) {
      const latest = mergedPlays.filter((p) => {
        const t = (p.type_text || p.type || '').toLowerCase();
        const mm = p.clock.match(/(\d+)/);
        return (t.includes('shot') || t.includes('goal') || t.includes('attempt')) && (mm ? parseInt(mm[1], 10) <= minute : false);
      }).slice(-1)[0] || null;
      setSelectedPlay(latest);
    }
  };

  useEffect(() => {
    if (!isPlayingTimeline) return;
    const interval = setInterval(() => {
      const next = timelineMinute + 2;
      if (next >= 120) { setIsPlayingTimeline(false); setMinuteValue(120); } else { setMinuteValue(next); }
    }, 350);
    return () => clearInterval(interval);
  });

  return (
    <div className="space-y-3.5 bg-[#121316] border border-white/10 rounded-2xl p-3.5 sm:p-4 shadow-xl select-none">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/50 font-tech">
        <div className="flex items-center gap-2">
          <Crosshair className="w-4 h-4 text-[#DFFF00]" />
          <span className="font-extrabold text-white tracking-wide uppercase">Tactical Match Centre</span>
          <span className="hidden sm:inline text-xs text-white/40">({homeTeam} vs {awayTeam})</span>
        </div>
        <div className="flex items-center gap-2">
          {viewMode === 'SHOTS' && (
            <button
              type="button"
              onClick={() => setIsHalfPitch((prev) => !prev)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/80 hover:text-white border border-white/10 text-xs font-bold font-mono transition cursor-pointer"
            >
              {isHalfPitch ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span>{isHalfPitch ? 'Full Pitch' : 'Attacking Half'}</span>
            </button>
          )}
          <span className="px-2.5 py-1 rounded-lg bg-[#DFFF00]/10 border border-[#DFFF00]/30 text-[11px] font-mono text-[#DFFF00] font-black uppercase tracking-wider">
            {formatTierLabel(tactics?.data_tier)}
          </span>
        </div>
      </div>

      <WebPitchRadarCanvas
        plays={shotPlays} allPlays={mergedPlays} tactics={tactics}
        selectedPlay={selectedPlay} onSelectPlay={setSelectedPlay}
        homeColor={hColor} awayColor={aColor} viewMode={viewMode}
        passNetworkSide={passNetworkSide} formations={formations}
        selectedPlayerName={selectedPlayerName} onSelectPlayerName={setSelectedPlayerName}
        heatmapTeam={heatmapTeam} homeTeam={homeTeam} awayTeam={awayTeam}
        isHalfPitch={isHalfPitch} timelineMinute={timelineMinute}
      />

      {activePassNode && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#0A0A0C] border border-[#DFFF00]/30 px-3.5 py-2 text-xs font-tech">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-[#DFFF00] text-[#0A0A0C] font-mono font-black">#{activePassNode.node.jersey || '-'}</span>
            <span className="font-bold text-white">{activePassNode.node.name}</span>
          </div>
          <div className="flex items-center gap-3 font-mono text-[11px] text-white/80">
            <span>{activePassNode.node.touches} touches</span>
            <span>xG Chain {activePassNode.node.avg_xg_chain.toFixed(2)}</span>
            {activePassNode.rating != null && (
              <span className="px-2 py-0.5 rounded bg-[#38BDF8] text-[#0A0A0C] font-black">{activePassNode.rating.toFixed(1)}</span>
            )}
            <button type="button" onClick={() => setSelectedPlayerName(null)} aria-label="Clear player" className="text-white/50 hover:text-white cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <WebPitchTimelineScrubber
        momentum={momentum} currentMinute={timelineMinute} onMinuteChange={handleMinuteChange}
        isPlaying={isPlayingTimeline} onTogglePlay={() => setIsPlayingTimeline((prev) => !prev)}
        onReset={() => { setIsPlayingTimeline(false); handleMinuteChange(120); }}
        plays={mergedPlays} homeColor={hColor} awayColor={aColor}
      />

      <WebPitchRadarControls
        plays={shotPlays} allPlays={mergedPlays} selectedPlay={selectedPlay} onSelectPlay={setSelectedPlay}
        onJumpToMinute={handleMinuteChange} viewMode={viewMode}
        onSelectViewMode={(mode) => {
          setViewMode(mode);
          if (mode === 'SHOTS' && !selectedPlay && shotPlays.length > 0) setSelectedPlay(shotPlays[0]);
        }}
        heatmapTeam={heatmapTeam} onSelectHeatmapTeam={setHeatmapTeam}
        passNetworkSide={passNetworkSide} onSelectPassNetworkSide={setPassNetworkSide}
        homeTeam={homeTeam} awayTeam={awayTeam} homeColor={hColor} awayColor={aColor}
        shotFilter={shotFilter} onSelectShotFilter={setShotFilter}
        selectedPlayerName={selectedPlayerName} onClearPlayerFilter={() => setSelectedPlayerName(null)}
      />

      {tactics && (
        <MatchTacticalIntelligenceFooter
          homeTeam={homeTeam} awayTeam={awayTeam} homeColor={hColor} awayColor={aColor}
          xgSummary={tactics.xg_summary} zoneControl={tactics.zone_control}
          playerRatings={tactics.player_ratings} aiBrief={tactics.ai_tactical_brief}
        />
      )}
    </div>
  );
}
