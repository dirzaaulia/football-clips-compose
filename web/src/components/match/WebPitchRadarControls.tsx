'use client';

import React, { useMemo } from 'react';
import { Target, Users, Shield, X, Share2, Grid3x3 } from 'lucide-react';
import { getContrastTextColor } from '@/lib/colors';
import { WebPitchPlay } from './WebPitchRadar';
import WebShotStepper, { WebHeatmapLegend } from './WebShotStepper';

export type ShotFilterType = 'ALL' | 'HOME' | 'AWAY' | 'GOALS';
export type PitchViewMode = 'SHOTS' | 'ZONES' | 'PASSES' | 'CONTROL' | 'FORMATIONS';

interface WebPitchRadarControlsProps {
  plays: WebPitchPlay[];
  allPlays?: WebPitchPlay[];
  selectedPlay: WebPitchPlay | null;
  onSelectPlay: (play: WebPitchPlay | null) => void;
  onJumpToMinute?: (minute: number) => void;
  viewMode: PitchViewMode;
  availableModes?: PitchViewMode[];
  onSelectViewMode: (mode: PitchViewMode) => void;
  heatmapTeam: 'ALL' | 'HOME' | 'AWAY';
  onSelectHeatmapTeam: (t: 'ALL' | 'HOME' | 'AWAY') => void;
  passNetworkSide?: 'home' | 'away';
  onSelectPassNetworkSide?: (side: 'home' | 'away') => void;
  homeTeam: string;
  awayTeam: string;
  homeColor?: string;
  awayColor?: string;
  shotFilter: ShotFilterType;
  onSelectShotFilter: (f: ShotFilterType) => void;
  selectedPlayerName?: string | null;
  onClearPlayerFilter?: () => void;
}

const MODES: ReadonlyArray<{ key: PitchViewMode; label: string; Icon: typeof Target }> = [
  { key: 'SHOTS', label: 'Shots xG', Icon: Target },
  { key: 'ZONES', label: 'Heatmap', Icon: Shield },
  { key: 'PASSES', label: 'Passes', Icon: Share2 },
  { key: 'CONTROL', label: 'Control', Icon: Grid3x3 },
  { key: 'FORMATIONS', label: 'Lineups', Icon: Users },
];

export default function WebPitchRadarControls({
  plays,
  allPlays = [],
  selectedPlay,
  onSelectPlay,
  onJumpToMinute,
  viewMode,
  availableModes,
  onSelectViewMode,
  heatmapTeam,
  onSelectHeatmapTeam,
  passNetworkSide = 'home',
  onSelectPassNetworkSide,
  homeTeam,
  awayTeam,
  homeColor = '#DFFF00',
  awayColor = '#38BDF8',
  shotFilter,
  onSelectShotFilter,
  selectedPlayerName,
  onClearPlayerFilter,
}: WebPitchRadarControlsProps) {
  const allGoals = useMemo(() => {
    const src = allPlays.length > 0 ? allPlays : plays;
    return src.filter((p) => {
      const t = (p.type_text || p.type || '').toLowerCase();
      return t.includes('goal') && !t.includes('kick') && !t.includes('goalkeeper');
    });
  }, [allPlays, plays]);
  const homeShort = homeTeam.split(' ')[0];
  const awayShort = awayTeam.split(' ')[0];
  const visibleModes = useMemo(
    () => (availableModes && availableModes.length > 0 ? MODES.filter((m) => availableModes.includes(m.key)) : MODES),
    [availableModes],
  );

  return (
    <div className="space-y-3 font-tech select-none">
      {visibleModes.length > 1 && <PitchModeTabBar visibleModes={visibleModes} viewMode={viewMode} onSelectViewMode={onSelectViewMode} />}

      {viewMode === 'FORMATIONS' && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-[#0A0A0C] border border-white/10 rounded-xl text-xs">
          <span className="text-white/60">Scrub timeline to inspect block compactness and substitutions.</span>
          {selectedPlayerName && (
            <button type="button" onClick={onClearPlayerFilter} className="flex items-center gap-1.5 bg-[#DFFF00]/15 border border-[#DFFF00]/40 px-2 py-1 rounded-lg text-[#DFFF00] font-black cursor-pointer">
              <span>{selectedPlayerName}</span>
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {viewMode === 'PASSES' && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-[#0A0A0C] border border-white/10 rounded-xl text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-white/50 font-bold uppercase mr-1">Network:</span>
            {(['home', 'away'] as const).map((side) => {
              const active = passNetworkSide === side;
              return (
                <button
                  key={side}
                  type="button"
                  onClick={() => onSelectPassNetworkSide?.(side)}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg font-black uppercase cursor-pointer"
                  style={{
                    backgroundColor: active ? (side === 'home' ? homeColor : awayColor) : '#16181D',
                    color: active ? getContrastTextColor(side === 'home' ? homeColor : awayColor) : 'rgba(255,255,255,0.75)',
                    border: active ? 'none' : '1px solid rgba(255,255,255,0.1)',
                  }}
                >
                  {side === 'home' ? homeShort : awayShort}
                </button>
              );
            })}
          </div>
          {selectedPlayerName && (
            <button type="button" onClick={onClearPlayerFilter} className="flex items-center gap-1 text-[#DFFF00] font-bold cursor-pointer">
              <span>{selectedPlayerName}</span>
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {viewMode === 'CONTROL' && (
        <div className="flex items-center justify-between gap-2 px-4 py-2 bg-[#0A0A0C] border border-white/10 rounded-xl text-xs text-white/65">
          <span>Zone dominance share across pitch thirds.</span>
          <span className="text-[#DFFF00] font-black uppercase shrink-0">Zone 14</span>
        </div>
      )}
      {viewMode === 'SHOTS' && (
        <div className="space-y-2 bg-[#0A0A0C] border border-white/10 rounded-xl p-3 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-white/50 font-bold uppercase mr-1">Filter:</span>
            {(['ALL', 'HOME', 'AWAY', 'GOALS'] as const).map((f) => {
              const lbl = f === 'ALL' ? 'All Shots' : f === 'HOME' ? homeShort : f === 'AWAY' ? awayShort : `Goals (${allGoals.length})`;
              const bg = f === 'ALL' ? '#FFFFFF' : f === 'HOME' ? homeColor : f === 'AWAY' ? awayColor : '#DFFF00';
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => onSelectShotFilter(f)}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg font-black uppercase transition cursor-pointer"
                  style={{
                    backgroundColor: shotFilter === f ? bg : '#16181D',
                    color: shotFilter === f ? getContrastTextColor(bg) : 'rgba(255,255,255,0.75)',
                    border: shotFilter === f ? 'none' : '1px solid rgba(255,255,255,0.1)',
                  }}
                >
                  {lbl}
                </button>
              );
            })}
          </div>
          <WebShotStepper plays={plays} selectedPlay={selectedPlay} onSelectPlay={onSelectPlay} />
          {allGoals.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-2 border-t border-white/5">
              <span className="text-[#DFFF00] uppercase font-black shrink-0">Jump to Goal:</span>
              {allGoals.map((g) => {
                const min = parseInt(g.clock, 10) || 0;
                const scorer = g.player?.trim().split(' ').slice(-1)[0] || 'Goal';
                const isHome = (g.team_name || '').toLowerCase().includes(homeTeam.toLowerCase());
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      onSelectPlay(g);
                      onJumpToMinute?.(Math.min(120, Math.max(0, min)));
                    }}
                    className={`min-h-[40px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-black uppercase shrink-0 cursor-pointer ${
                      selectedPlay?.id === g.id ? 'bg-[#DFFF00] text-[#0A0A0C]' : 'bg-white/5 text-white/90 border border-white/10'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: isHome ? homeColor : awayColor }} />
                    <span>{g.clock} {scorer}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {viewMode === 'ZONES' && (
        <div className="space-y-2 bg-[#0A0A0C] border border-white/10 rounded-xl p-3 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-white/50 font-bold uppercase mr-1">Team Focus:</span>
            {(['ALL', 'HOME', 'AWAY'] as const).map((t) => {
              const lbl = t === 'ALL' ? 'Both Teams' : t === 'HOME' ? homeShort : awayShort;
              const bg = t === 'HOME' ? homeColor : t === 'AWAY' ? awayColor : '#DFFF00';
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => onSelectHeatmapTeam(t)}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg font-black uppercase transition cursor-pointer"
                  style={{
                    backgroundColor: heatmapTeam === t ? bg : '#16181D',
                    color: heatmapTeam === t ? getContrastTextColor(bg) : 'rgba(255,255,255,0.75)',
                    border: heatmapTeam === t ? 'none' : '1px solid rgba(255,255,255,0.1)',
                  }}
                >
                  {lbl}
                </button>
              );
            })}
          </div>
          <WebHeatmapLegend />
        </div>
      )}
    </div>
  );
}

function PitchModeTabBar({
  visibleModes,
  viewMode,
  onSelectViewMode,
}: {
  visibleModes: ReadonlyArray<{ key: PitchViewMode; label: string; Icon: typeof Target }>;
  viewMode: PitchViewMode;
  onSelectViewMode: (mode: PitchViewMode) => void;
}) {
  return (
    <div className="flex items-center gap-1 p-1 bg-[#0A0A0C] border border-white/10 rounded-xl overflow-x-auto no-scrollbar">
      {visibleModes.map(({ key, label, Icon }) => (
        <button
          key={key}
          type="button"
          onClick={() => onSelectViewMode(key)}
          className={`flex-1 min-w-[78px] min-h-[40px] flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer shrink-0 ${
            viewMode === key ? 'bg-[#DFFF00] text-[#0A0A0C] shadow-md' : 'text-white/75 hover:text-white'
          }`}
        >
          <Icon className="w-3.5 h-3.5 shrink-0" />
          <span className="whitespace-nowrap">{label}</span>
        </button>
      ))}
    </div>
  );
}