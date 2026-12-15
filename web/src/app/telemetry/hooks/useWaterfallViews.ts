'use client';

import { useMemo } from 'react';
import type { CoverageFilterType, DbFinishedMatch, MatchWaterfall, TelemetryPayload } from '../types';
import { computeCoverageMetrics, matchesCoverageFilter } from '../coverageMetricsHelper';
import { buildMatchWaterfalls } from '../mapper';
import { groupWaterfallsByWeekAndCompetition } from '../grouping';
import type { ChannelLookupMap } from '../mapperHelper';
import type { WaterfallTraceRow } from '../waterfallTraceHelper';
import { countLiveMatches } from './telemetryDashboardHelpers';

interface WaterfallViewInputs {
  data: TelemetryPayload | null;
  dbFinishedMatches: DbFinishedMatch[];
  channelLookup: ChannelLookupMap;
  waterfallTraces: WaterfallTraceRow[];
  searchQuery: string;
  statusFilter: CoverageFilterType;
}

function matchesSearch(wf: MatchWaterfall, searchQuery: string): boolean {
  if (!searchQuery) return true;
  return wf.title.toLowerCase().includes(searchQuery.toLowerCase()) || wf.matchId.includes(searchQuery);
}

/** Derives the waterfall list, coverage metrics, filtered/grouped views and live match count. */
export function useWaterfallViews(inputs: WaterfallViewInputs) {
  const { data, dbFinishedMatches, channelLookup, waterfallTraces, searchQuery, statusFilter } = inputs;
  const waterfalls: MatchWaterfall[] = useMemo(
    () => buildMatchWaterfalls(data?.events || [], dbFinishedMatches, channelLookup, waterfallTraces),
    [data, dbFinishedMatches, channelLookup, waterfallTraces],
  );
  const coverageMetrics = useMemo(() => computeCoverageMetrics(waterfalls), [waterfalls]);
  const filteredWaterfalls = useMemo(
    () => waterfalls.filter((wf) => matchesSearch(wf, searchQuery) && matchesCoverageFilter(wf, statusFilter)),
    [waterfalls, searchQuery, statusFilter],
  );
  const groupedWaterfalls = useMemo(() => groupWaterfallsByWeekAndCompetition(filteredWaterfalls), [filteredWaterfalls]);
  const liveMatchesCount = useMemo(() => countLiveMatches(data?.events), [data]);

  return {
    waterfalls,
    coverageMetrics,
    filteredWaterfalls,
    groupedWaterfalls,
    unlinkedCount: coverageMetrics.unlinkedCount,
    liveMatchesCount,
  };
}
