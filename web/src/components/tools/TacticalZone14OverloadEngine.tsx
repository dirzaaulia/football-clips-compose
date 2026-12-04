'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { Network, Sparkles, Filter } from 'lucide-react';
import { ALL_SUPPORTED_COMPETITIONS, fetchLiveStandings } from '@/lib/tools-data';
import { fetchClubRealSpatialAggregate, type ClubSpatialAggregate } from '@/lib/tools-tactics-aggregator';
import Zone14TacticalCanvas, { type CorridorType, type DynamicClubTactics } from './Zone14TacticalCanvas';

const CORRIDORS: Array<{ id: CorridorType; label: string }> = [
  { id: 'zone14', label: 'Zone 14 Danger' },
  { id: 'leftHalf', label: 'Left Half-Space' },
  { id: 'rightHalf', label: 'Right Half-Space' },
  { id: 'leftWing', label: 'Left Wing' },
  { id: 'rightWing', label: 'Right Wing' },
  { id: 'box', label: 'Penalty Box' },
];

const FALLBACK_CLUB: DynamicClubTactics = {
  id: 'default',
  name: 'Loading Club...',
  shortName: 'CLB',
  league: 'PL',
  played: 0,
  goalsForPerMatch: 0,
  goalsAgainstPerMatch: 0,
  ppg: 0,
  goalDiff: 0,
};

export default function TacticalZone14OverloadEngine() {
  const [selectedComp, setSelectedComp] = useState('PL');
  const [clubs, setClubs] = useState<DynamicClubTactics[]>([]);
  const [selectedClubId, setSelectedClubId] = useState('');
  const [activeCorridor, setActiveCorridor] = useState<CorridorType>('zone14');
  const [spatial, setSpatial] = useState<ClubSpatialAggregate | null>(null);
  const [loadedComp, setLoadedComp] = useState('');
  const isLoading = loadedComp !== selectedComp;

  useEffect(() => {
    let active = true;
    fetchLiveStandings(selectedComp).then((standings) => {
      if (!active) return;
      const mapped: DynamicClubTactics[] = standings.map((s, idx) => {
        const played = Math.max(1, s.played_games || 1);
        return {
          id: String(s.team_id || idx),
          name: s.team_name,
          shortName: (s.team_name || 'CLB').slice(0, 3).toUpperCase(),
          league: selectedComp,
          played,
          goalsForPerMatch: Number(((s.goals_for || 0) / played).toFixed(2)),
          goalsAgainstPerMatch: Number(((s.goals_against || 0) / played).toFixed(2)),
          ppg: Number(((s.points || 0) / played).toFixed(2)),
          goalDiff: s.goal_difference || 0,
        };
      });
      setClubs(mapped);
      if (mapped.length > 0) setSelectedClubId(mapped[0].id);
      setLoadedComp(selectedComp);
    });
    return () => { active = false; };
  }, [selectedComp]);

  const currentClub = useMemo(
    () => clubs.find((c) => c.id === selectedClubId) || clubs[0] || FALLBACK_CLUB,
    [clubs, selectedClubId],
  );

  useEffect(() => {
    let active = true;
    if (!currentClub || currentClub.id === 'default') return;
    fetchClubRealSpatialAggregate(currentClub.name, selectedComp).then((agg) => {
      if (active) setSpatial(agg);
    });
    return () => { active = false; };
  }, [currentClub, selectedComp]);

  return (
    <div className="w-full bg-[#1A1C22] rounded-2xl border border-white/10 p-5 shadow-xl flex flex-col gap-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Network className="w-4 h-4 text-[#DFFF00]" />
          <h3 className="font-scoreboard text-lg sm:text-xl text-white uppercase tracking-wider">
            Club Spatial &amp; Attacking Zones
          </h3>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className="text-[10px] font-tech text-[#DFFF00] bg-[#DFFF00]/10 px-2.5 py-0.5 rounded-full border border-[#DFFF00]/30 font-bold uppercase flex items-center gap-1">
            <Sparkles className="w-3 h-3" />
            {spatial?.hasSpatialData ? 'REAL MATCH TACTICS DATA' : 'LIVE STANDINGS TELEMETRY'}
          </span>
          <Link href="/fixtures" className="text-[10px] font-tech text-sky-400 hover:text-white underline uppercase font-bold">
            Live Match Centre &rarr;
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-tech text-xs">
        <div className="flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-white/40 shrink-0" />
          <select
            aria-label="Select competition"
            value={selectedComp}
            onChange={(e) => setSelectedComp(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-[#0D0E11] border border-white/10 text-white font-semibold focus:outline-none focus:border-[#DFFF00]"
          >
            {ALL_SUPPORTED_COMPETITIONS.map((c) => (
              <option key={c.code} value={c.code}>{c.name}</option>
            ))}
          </select>
        </div>
        <select
          aria-label="Select club"
          value={selectedClubId}
          onChange={(e) => setSelectedClubId(e.target.value)}
          disabled={isLoading || clubs.length === 0}
          className="w-full px-3 py-2 rounded-xl bg-[#0D0E11] border border-white/10 text-white font-semibold focus:outline-none focus:border-[#DFFF00]"
        >
          {clubs.length === 0 ? (
            <option value="">Loading clubs...</option>
          ) : (
            clubs.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.goalsForPerMatch.toFixed(2)} GF/90)
              </option>
            ))
          )}
        </select>
      </div>

      <div className="flex flex-wrap gap-2">
        {CORRIDORS.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setActiveCorridor(c.id)}
            className={`px-3 py-1.5 rounded-xl font-tech text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
              activeCorridor === c.id
                ? 'bg-[#DFFF00] text-[#0A0A0C] shadow-[0_0_12px_rgba(223,255,0,0.25)]'
                : 'bg-[#121316] text-white/60 hover:text-white border border-white/10'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <Zone14TacticalCanvas currentClub={currentClub} activeCorridor={activeCorridor} spatial={spatial} />
    </div>
  );
}
