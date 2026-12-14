import React, { useState, useMemo, useEffect } from 'react';
import { Activity, Calendar, Filter } from 'lucide-react';
import type { PipelineInfo, TelemetryEvent } from '../types';
import { MatchLiveCard } from './MatchLiveCard';
import { CompetitionFixtureCard, type GroupedCompetitionFixtures } from './CompetitionFixtureCard';
import {
  buildGroupedEventFixtures,
  buildGroupedLiveMatches,
  fetchScheduledFixturesGroups,
  filterLiveScoreEvents,
} from './liveScoresDataHelper';

interface LiveScoresPipelineViewProps {
  pipelineInfo?: PipelineInfo;
  events: TelemetryEvent[];
}

export function LiveScoresPipelineView({ pipelineInfo, events }: LiveScoresPipelineViewProps) {
  const [subTab, setSubTab] = useState<'live' | 'fixtures'>('live');
  const [filterType, setFilterType] = useState<string>('ALL');
  const [dbFixtures, setDbFixtures] = useState<GroupedCompetitionFixtures[]>([]);

  const matchEvents = useMemo(() => filterLiveScoreEvents(events), [events]);
  const groupedMatches = useMemo(() => buildGroupedLiveMatches(matchEvents), [matchEvents]);
  const groupedCompetitions = useMemo(() => buildGroupedEventFixtures(matchEvents), [matchEvents]);

  useEffect(() => {
    let active = true;
    fetchScheduledFixturesGroups().then((res) => {
      if (active && res.length > 0) setDbFixtures(res);
    });
    return () => {
      active = false;
    };
  }, []);

  const displayedCompetitions = groupedCompetitions.length > 0 ? groupedCompetitions : dbFixtures;

  const filteredMatches = useMemo(() => {
    if (filterType === 'ALL') return groupedMatches;
    return groupedMatches.filter((m) =>
      m.events.some((ev) => (ev.event_text || '').includes(`[${filterType}]`)),
    );
  }, [groupedMatches, filterType]);

  return (
    <div className="space-y-5">
      <div className="bg-[#121316] border border-white/10 rounded-2xl p-5 grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div>
          <p className="text-xs font-mono text-white/60 uppercase tracking-wider">Engine Status</p>
          <div className="flex items-center gap-1.5 mt-1">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <p className="text-sm font-bold text-white">{pipelineInfo?.status || 'Active'}</p>
          </div>
        </div>
        <div>
          <p className="text-xs font-mono text-white/60 uppercase tracking-wider">Live Ticker Cadence</p>
          <p className="text-sm font-bold text-emerald-400 mt-1">60s (Semi-Live)</p>
        </div>
        <div>
          <p className="text-xs font-mono text-white/60 uppercase tracking-wider">Fixture Sync Cadence</p>
          <p className="text-sm font-bold text-[#DFFF00] mt-1">12h (H-2 to H+7)</p>
        </div>
        <div>
          <p className="text-xs font-mono text-white/60 uppercase tracking-wider">Last Sync</p>
          <p className="text-xs font-mono text-white/80 mt-1 truncate">
            {pipelineInfo?.last_sync ? new Date(pipelineInfo.last_sync).toLocaleTimeString() : 'Recent'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 border-b border-white/10 pb-3">
        <button
          onClick={() => setSubTab('live')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-mono font-bold transition ${
            subTab === 'live'
              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-sm'
              : 'text-white/60 hover:text-white hover:bg-[#1A1C22] border border-transparent'
          }`}
        >
          <Activity className="w-4 h-4" />
          <span>Live Scores ({groupedMatches.length} Matches)</span>
        </button>

        <button
          onClick={() => setSubTab('fixtures')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-mono font-bold transition ${
            subTab === 'fixtures'
              ? 'bg-[#DFFF00]/12 text-[#DFFF00] border border-[#DFFF00]/35 shadow-sm'
              : 'text-white/60 hover:text-white hover:bg-[#1A1C22] border border-transparent'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Fixture Sync ({displayedCompetitions.length} Competitions)</span>
        </button>
      </div>

      {subTab === 'live' ? (
        <div className="space-y-4">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <Filter className="w-3.5 h-3.5 text-white/60 shrink-0 ml-1" />
            {['ALL', 'LIVE SCORE', 'GOAL', 'CARD', 'SUBSTITUTION', 'KICKOFF', 'FULL TIME', 'STATUS PROTECTED'].map((ft) => (
              <button
                key={ft}
                onClick={() => setFilterType(ft)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition shrink-0 ${
                  filterType === ft
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-[#121316] text-white/60 hover:text-white hover:bg-white/10 border border-white/10'
                }`}
              >
                {ft}
              </button>
            ))}
          </div>

          {filteredMatches.length === 0 ? (
            <div className="p-12 text-center text-white/45 font-mono text-sm bg-[#121316]/40 rounded-xl border border-white/10">
              No live score match events found in the current buffer.
            </div>
          ) : (
            filteredMatches.map((m) => <MatchLiveCard key={m.matchId} match={m} />)
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {displayedCompetitions.length === 0 ? (
            <div className="p-12 text-center text-white/45 font-mono text-sm bg-[#121316]/40 rounded-xl border border-white/10">
              No upcoming fixture ingestions recorded in this cycle. Next fixture schedule sync runs on a 12-hour cadence.
            </div>
          ) : (
            displayedCompetitions.map((group) => (
              <CompetitionFixtureCard key={group.competition} group={group} />
            ))
          )}
        </div>
      )}
    </div>
  );
}
