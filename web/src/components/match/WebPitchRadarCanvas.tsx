'use client';

import React, { useRef, useMemo } from 'react';
import { X } from 'lucide-react';
import { WebPitchPlay } from './WebPitchRadar';
import { resolveDistinctTeamColors } from '@/lib/colors';
import { MatchFormations } from '@/lib/database';
import { calculateStarterPositions } from './WebPitchFormationHelper';
import WebPitchPlayersOverlay from './WebPitchPlayersOverlay';
import WebPitchShotMapOverlay from './WebPitchShotMapOverlay';
import WebPitchAnimatedTrace from './WebPitchAnimatedTrace';
import WebPitchHeatmapOverlay from './WebPitchHeatmapOverlay';
import WebPitchPlayerCardHUD from './WebPitchPlayerCardHUD';
import WebPitchGoalmouthHUD from './WebPitchGoalmouthHUD';
import WebPitchCanvasHUD from './WebPitchCanvasHUD';
import WebPitchPassNetworkOverlay from './WebPitchPassNetworkOverlay';
import WebPitchZoneControlOverlay from './WebPitchZoneControlOverlay';
import WebPitchCanvasMarkings from './WebPitchCanvasMarkings';
import { MatchTacticsResponse, PassNetworkSideDto, ZoneControlDto } from '@/lib/tactics-client';
import { PitchViewMode } from './WebPitchRadarControls';
import { calculateShotXg, calculateShotXgot } from './WebPitchXgHelper';

const EMPTY_PASS_NETWORK: PassNetworkSideDto = { available: false, total_passes_analyzed: 0, nodes: [], links: [] };
const EMPTY_ZONE_CONTROL: ZoneControlDto = {
  available: false, zone14_home_pct: 50, zone14_away_pct: 50, field_tilt_home_pct: 50,
  final_third_entries_home: 0, final_third_entries_away: 0, cells: [],
};

interface WebPitchRadarCanvasProps {
  plays: WebPitchPlay[];
  allPlays?: WebPitchPlay[];
  tactics?: MatchTacticsResponse | null;
  selectedPlay: WebPitchPlay | null;
  onSelectPlay: (play: WebPitchPlay | null) => void;
  homeColor?: string | null;
  awayColor?: string | null;
  viewMode: PitchViewMode;
  passNetworkSide?: 'home' | 'away';
  formations?: MatchFormations | null;
  selectedPlayerName?: string | null;
  onSelectPlayerName?: (name: string | null) => void;
  heatmapTeam: 'ALL' | 'HOME' | 'AWAY';
  homeTeam: string;
  awayTeam: string;
  timelineMinute?: number;
}

export default function WebPitchRadarCanvas({
  plays,
  allPlays = [],
  tactics,
  selectedPlay,
  onSelectPlay,
  homeColor,
  awayColor,
  viewMode,
  passNetworkSide = 'home',
  formations,
  selectedPlayerName,
  onSelectPlayerName,
  heatmapTeam,
  homeTeam,
  awayTeam,
  timelineMinute = 120,
}: WebPitchRadarCanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const { homeColor: hColor, awayColor: aColor } = resolveDistinctTeamColors(homeColor, awayColor);

  const homeNodes = useMemo(() => calculateStarterPositions(formations?.home, true), [formations?.home]);
  const awayNodes = useMemo(() => calculateStarterPositions(formations?.away, false), [formations?.away]);

  const selectedNode = useMemo(() => {
    if (!selectedPlayerName) return null;
    return [...homeNodes, ...awayNodes].find((n) =>
      n.player.name.toLowerCase().includes(selectedPlayerName.toLowerCase()),
    );
  }, [selectedPlayerName, homeNodes, awayNodes]);

  const viewBox = '0 0 105 68';

  const isSelectedHome = selectedPlay?.team_name?.toLowerCase().includes(homeTeam.toLowerCase()) ?? true;

  const goalmouthPayload = useMemo(
    () => buildGoalmouthPayload(viewMode, selectedPlay, isSelectedHome),
    [viewMode, selectedPlay, isSelectedHome],
  );

  return (
    <div className="space-y-2.5">
      <div className="relative aspect-[1.54/1] w-full rounded-2xl overflow-hidden bg-[#0A0A0C] border border-white/10 shadow-[inset_0_2px_24px_rgba(0,0,0,0.95)] select-none">
        <svg ref={svgRef} className="absolute inset-0 w-full h-full" viewBox={viewBox}>
          <WebPitchCanvasMarkings />

        {/* View Mode Layers */}
        {viewMode === 'FORMATIONS' && (
          <WebPitchPlayersOverlay
            homeNodes={homeNodes}
            awayNodes={awayNodes}
            homeColor={hColor}
            awayColor={aColor}
            selectedPlayerName={selectedPlayerName}
            onPlayerClick={(node) => onSelectPlayerName?.(node.player.name)}
            activePlayPlayer={selectedPlay?.player}
            timelineMinute={timelineMinute}
            plays={allPlays.length > 0 ? allPlays : plays}
          />
        )}

        {viewMode === 'ZONES' && (
          <WebPitchHeatmapOverlay
            plays={plays}
            heatmapPoints={tactics?.heatmap_points}
            timelineMinute={timelineMinute}
            selectedPlayerName={selectedPlayerName}
            heatmapTeam={heatmapTeam}
            homeTeam={homeTeam}
            awayTeam={awayTeam}
            homeColor={hColor}
            awayColor={aColor}
          />
        )}

        {viewMode === 'PASSES' && (
          <WebPitchPassNetworkOverlay
            network={
              (passNetworkSide === 'home' ? tactics?.pass_network?.home : tactics?.pass_network?.away) ??
              EMPTY_PASS_NETWORK
            }
            teamName={passNetworkSide === 'home' ? homeTeam : awayTeam}
            teamColor={passNetworkSide === 'home' ? hColor : aColor}
            selectedPlayerName={selectedPlayerName}
            onSelectPlayer={onSelectPlayerName}
          />
        )}

        {viewMode === 'CONTROL' && (
          <WebPitchZoneControlOverlay
            zoneControl={tactics?.zone_control ?? EMPTY_ZONE_CONTROL}
            homeColor={hColor}
            awayColor={aColor}
          />
        )}
        {viewMode === 'SHOTS' && (
          <WebPitchShotMapOverlay
            plays={plays}
            selectedPlay={selectedPlay}
            onSelectPlay={onSelectPlay}
            homeColor={hColor}
            awayColor={aColor}
            homeTeam={homeTeam}
            awayTeam={awayTeam}
          />
        )}

        {viewMode === 'SHOTS' && selectedPlay && (
          <WebPitchAnimatedTrace
            play={selectedPlay}
            teamColor={isSelectedHome ? hColor : aColor}
          />
        )}
      </svg>

      {/* Selected Player HUD Card */}
      {viewMode === 'FORMATIONS' && selectedNode && (
        <WebPitchPlayerCardHUD
          node={selectedNode}
          teamColor={selectedNode.isHome ? hColor : aColor}
          onClose={() => onSelectPlayerName?.(null)}
        />
      )}

      {/* Tactical Canvas Legend HUD */}
      <WebPitchCanvasHUD
        plays={plays}
        viewMode={viewMode}
        homeTeam={homeTeam}
        awayTeam={awayTeam}
        homeColor={hColor}
        awayColor={aColor}
      />
      </div>

      {goalmouthPayload && selectedPlay && (
        <GoalmouthInspectorRow
          selectedPlay={selectedPlay}
          goalmouthPayload={goalmouthPayload}
          plays={plays}
          onSelectPlay={onSelectPlay}
          onClose={() => onSelectPlay(null)}
        />
      )}
    </div>
  );
}

function buildGoalmouthPayload(
  viewMode: PitchViewMode,
  selectedPlay: WebPitchPlay | null,
  isSelectedHome: boolean,
) {
  if (viewMode !== 'SHOTS' || !selectedPlay) return null;
  const xgVal = selectedPlay.xg ?? calculateShotXg(selectedPlay, isSelectedHome);
  const xgotVal = calculateShotXgot(xgVal, selectedPlay.goal_position_y);
  const lowerType = (selectedPlay.type_text || selectedPlay.type || '').toLowerCase();
  const outcomeLabel = lowerType.includes('goal')
    ? 'Goal'
    : lowerType.includes('saved') || lowerType.includes('save')
    ? 'Saved'
    : 'Off Target';
  return { xgVal, xgotVal, outcomeLabel };
}

function GoalmouthInspectorRow({
  selectedPlay,
  goalmouthPayload,
  plays,
  onSelectPlay,
  onClose,
}: {
  selectedPlay: WebPitchPlay;
  goalmouthPayload: { xgVal: number; xgotVal: number; outcomeLabel: string };
  plays: WebPitchPlay[];
  onSelectPlay: (play: WebPitchPlay | null) => void;
  onClose: () => void;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-[#0A0A0C] border border-white/10 p-3 text-xs font-tech">
      <div className="space-y-1 min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="font-bold text-white truncate">
            {selectedPlay.clock} • {selectedPlay.player || 'Unknown'} ({goalmouthPayload.outcomeLabel})
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shot details"
            className="p-1 rounded-lg bg-white/5 hover:bg-white/15 text-white/70 hover:text-white transition cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
        <p className="text-xs text-white/70 line-clamp-2">{selectedPlay.text}</p>
      </div>
      <div className="w-full sm:w-52 shrink-0">
        <WebPitchGoalmouthHUD
          goalPosY={selectedPlay.goal_position_y}
          outcomeLabel={goalmouthPayload.outcomeLabel}
          xg={goalmouthPayload.xgVal}
          xgot={goalmouthPayload.xgotVal}
          shots={plays}
          selectedShotId={selectedPlay.id}
          onSelectShot={onSelectPlay}
        />
      </div>
    </div>
  );
}
