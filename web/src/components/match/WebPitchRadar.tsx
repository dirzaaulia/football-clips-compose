'use client';

import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { ActivePassNodeStrip, BoxscoreTacticalNotice, WebPitchRadarHeader, ZeroMinuteShotsNotice } from './WebPitchRadarComponents';
import { MatchFormations } from '@/lib/database';
import { MatchTacticsResponse } from '@/lib/tactics-client';
import WebPitchRadarCanvas from './WebPitchRadarCanvas';
import WebPitchRadarControls, { PitchViewMode, ShotFilterType } from './WebPitchRadarControls';
import WebPitchTimelineScrubber from './WebPitchTimelineScrubber';
import MatchTacticalIntelligenceFooter from './MatchTacticalIntelligenceFooter';
import { computeAvailablePitchModes, mergeTacticsShotPlays, resolvePitchMomentum } from './WebPitchTacticsHelper';
import { resolveDistinctTeamColors } from '@/lib/colors';

export type { PitchViewMode } from './WebPitchRadarControls';

export interface WebPitchPlay {
  id: string; clock: string; type: string; type_text: string; text: string;
  player?: string; assist?: string; team_name?: string; side?: 'home' | 'away';
  x_percent?: number; y_percent?: number; target_x?: number | null; target_y?: number | null;
  goal_position_y?: number | null; period?: number | string; seconds?: number | null; xg?: number;
}

interface WebPitchRadarProps {
  plays: WebPitchPlay[]; homeTeam: string; awayTeam: string; isLive?: boolean;
  homeColor?: string | null; awayColor?: string | null; formations?: MatchFormations | null;
  tactics?: MatchTacticsResponse | null; timelineMinute?: number; onTimelineMinuteChange?: (minute: number) => void;
}

function isShotPlayInFilter(p: WebPitchPlay, timelineMinute: number, shotFilter: ShotFilterType, homeTeam: string, awayTeam: string): boolean {
  const t = (p.type_text || p.type || '').toLowerCase();
  const txt = (p.text || '').toLowerCase();
  if (t.includes('goal kick') || t.includes('goalkeeper')) return false;
  const isGoal = t.includes('goal') && !t.includes('kick');
  if (!t.includes('shot') && !isGoal && !t.includes('attempt') && !t.includes('save') && !txt.includes('saved')) return false;
  const m = p.clock.match(/(\d+)/);
  if ((m ? parseInt(m[1], 10) : 0) > timelineMinute) return false;
  if (shotFilter === 'GOALS') return isGoal;
  const tName = (p.team_name || '').toLowerCase();
  if (shotFilter === 'HOME') return p.side === 'home' || tName.includes(homeTeam.toLowerCase());
  if (shotFilter === 'AWAY') return p.side === 'away' || tName.includes(awayTeam.toLowerCase());
  return true;
}

function useTimelinePlayback(isPlaying: boolean, minuteRef: React.MutableRefObject<number>, setMinuteValue: (n: number) => void, setIsPlaying: (b: boolean) => void) {
  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      const next = minuteRef.current + 2;
      if (next >= 120) {
        setIsPlaying(false);
        setMinuteValue(120);
      } else {
        setMinuteValue(next);
      }
    }, 300);
    return () => clearInterval(interval);
  }, [isPlaying, minuteRef, setMinuteValue, setIsPlaying]);
}

function usePitchRadarDerived(
  plays: WebPitchPlay[], tactics: MatchTacticsResponse | null | undefined, formations: MatchFormations | null | undefined,
  selectedMode: PitchViewMode | null, timelineMinute: number, shotFilter: ShotFilterType,
  homeTeam: string, awayTeam: string, selectedPlayerName: string | null, passNetworkSide: 'home' | 'away',
) {
  const hasLineups = Boolean(formations?.home?.starters?.length || formations?.away?.starters?.length);
  const mergedPlays = useMemo(() => mergeTacticsShotPlays(plays, tactics), [plays, tactics]);
  const momentum = useMemo(() => resolvePitchMomentum(mergedPlays, tactics), [mergedPlays, tactics]);
  const availableModes = useMemo(() => computeAvailablePitchModes(mergedPlays, tactics, hasLineups), [mergedPlays, tactics, hasLineups]);
  const viewMode: PitchViewMode = selectedMode && availableModes.includes(selectedMode) ? selectedMode : availableModes[0] || 'FORMATIONS';
  const shotPlays = useMemo(() => mergedPlays.filter((p) => isShotPlayInFilter(p, timelineMinute, shotFilter, homeTeam, awayTeam)), [mergedPlays, timelineMinute, shotFilter, homeTeam, awayTeam]);
  const activePassNode = useMemo(() => {
    if (viewMode !== 'PASSES' || !selectedPlayerName) return null;
    const net = passNetworkSide === 'home' ? tactics?.pass_network?.home : tactics?.pass_network?.away;
    const node = net?.nodes.find((n) => n.name.toLowerCase().includes(selectedPlayerName.toLowerCase()));
    if (!node) return null;
    const rating = tactics?.player_ratings?.find((r) => r.name.toLowerCase().includes(node.name.toLowerCase()))?.rating;
    return { node, rating };
  }, [viewMode, selectedPlayerName, passNetworkSide, tactics?.pass_network, tactics?.player_ratings]);
  return { mergedPlays, momentum, availableModes, viewMode, shotPlays, activePassNode };
}

export default function WebPitchRadar({
  plays, homeTeam, awayTeam, homeColor, awayColor, formations, tactics, timelineMinute: controlledMinute, onTimelineMinuteChange,
}: WebPitchRadarProps) {
  const [selectedMode, setSelectedMode] = useState<PitchViewMode | null>(null);
  const [passNetworkSide, setPassNetworkSide] = useState<'home' | 'away'>('home');
  const [selectedPlay, setSelectedPlay] = useState<WebPitchPlay | null>(null);
  const [selectedPlayerName, setSelectedPlayerName] = useState<string | null>(null);
  const [heatmapTeam, setHeatmapTeam] = useState<'ALL' | 'HOME' | 'AWAY'>('ALL');
  const [shotFilter, setShotFilter] = useState<ShotFilterType>('ALL');
  const [internalMinute, setInternalMinute] = useState(120);
  const [isPlayingTimeline, setIsPlayingTimeline] = useState(false);
  const timelineMinute = controlledMinute ?? internalMinute;
  const minuteRef = useRef(timelineMinute);
  useEffect(() => { minuteRef.current = timelineMinute; }, [timelineMinute]);
  const setMinuteValue = useCallback((next: number) => { minuteRef.current = next; setInternalMinute(next); onTimelineMinuteChange?.(next); }, [onTimelineMinuteChange]);
  useTimelinePlayback(isPlayingTimeline, minuteRef, setMinuteValue, setIsPlayingTimeline);
  const { homeColor: hColor, awayColor: aColor } = resolveDistinctTeamColors(homeColor, awayColor);
  const d = usePitchRadarDerived(plays, tactics, formations, selectedMode, timelineMinute, shotFilter, homeTeam, awayTeam, selectedPlayerName, passNetworkSide);
  const handleMinuteChange = (minute: number) => {
    setMinuteValue(minute);
    const m = selectedPlay?.clock.match(/(\d+)/);
    if (selectedPlay && (m ? parseInt(m[1], 10) : 0) > minute) {
      setSelectedPlay(d.mergedPlays.filter((p) => isShotPlayInFilter(p, minute, 'ALL', homeTeam, awayTeam)).slice(-1)[0] || null);
    }
  };
  return (
    <div className="space-y-3.5 bg-[#121316] border border-white/10 rounded-2xl p-3.5 sm:p-4 shadow-xl select-none">
      <WebPitchRadarHeader homeTeam={homeTeam} awayTeam={awayTeam} />
      {d.availableModes.length > 0 ? (
        <WebPitchRadarCanvas
          plays={d.shotPlays} allPlays={d.mergedPlays} tactics={tactics} selectedPlay={selectedPlay} onSelectPlay={setSelectedPlay}
          homeColor={hColor} awayColor={aColor} viewMode={d.viewMode} passNetworkSide={passNetworkSide} formations={formations}
          selectedPlayerName={selectedPlayerName} onSelectPlayerName={setSelectedPlayerName}
          heatmapTeam={heatmapTeam} homeTeam={homeTeam} awayTeam={awayTeam} timelineMinute={timelineMinute}
        />
      ) : <BoxscoreTacticalNotice />}
      {d.activePassNode && <ActivePassNodeStrip activePassNode={d.activePassNode} onClear={() => setSelectedPlayerName(null)} />}
      {d.availableModes.length > 0 && (
        <WebPitchTimelineScrubber momentum={d.momentum} currentMinute={timelineMinute} onMinuteChange={handleMinuteChange} isPlaying={isPlayingTimeline} onTogglePlay={() => setIsPlayingTimeline((v) => !v)} onReset={() => { setIsPlayingTimeline(false); handleMinuteChange(0); }} plays={d.mergedPlays} homeColor={hColor} awayColor={aColor} />
      )}
      {d.viewMode === 'SHOTS' && timelineMinute === 0 && d.shotPlays.length === 0 && <ZeroMinuteShotsNotice onJumpFullTime={() => handleMinuteChange(120)} />}
      {d.availableModes.length > 0 && (
        <WebPitchRadarControls
          plays={d.shotPlays} allPlays={d.mergedPlays} selectedPlay={selectedPlay} onSelectPlay={setSelectedPlay}
          onJumpToMinute={handleMinuteChange} viewMode={d.viewMode} availableModes={d.availableModes}
          onSelectViewMode={(mode) => { setSelectedMode(mode); if (mode === 'SHOTS' && !selectedPlay && d.shotPlays.length > 0) setSelectedPlay(d.shotPlays[0]); }}
          heatmapTeam={heatmapTeam} onSelectHeatmapTeam={setHeatmapTeam} passNetworkSide={passNetworkSide} onSelectPassNetworkSide={setPassNetworkSide}
          homeTeam={homeTeam} awayTeam={awayTeam} homeColor={hColor} awayColor={aColor} shotFilter={shotFilter} onSelectShotFilter={setShotFilter}
          selectedPlayerName={selectedPlayerName} onClearPlayerFilter={() => setSelectedPlayerName(null)}
        />
      )}
      {tactics && (
        <MatchTacticalIntelligenceFooter homeTeam={homeTeam} awayTeam={awayTeam} homeColor={hColor} awayColor={aColor} xgSummary={tactics.xg_summary} xgRace={tactics.xg_race} shotMap={tactics.shot_map} zoneControl={tactics.zone_control} playerRatings={tactics.player_ratings} aiBrief={tactics.ai_tactical_brief} />
      )}
    </div>
  );
}
