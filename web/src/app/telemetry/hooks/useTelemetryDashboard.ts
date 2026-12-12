'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { adminClearTelemetry, adminReadTable } from '@/lib/api-gateway';
import { probeTailscaleAdminGateway } from '@/lib/tailscale-gateway';
import type { TelemetryPayload, MatchWaterfall, NotificationsPayload, AudiencePayload, AppSessionItem, UserAnalyticsEvent, DbFinishedMatch, CoverageFilterType, SeasonFilterType } from '../types';
import { fetchFinishedMatchesBySeason, fetchTelemetryChannels, computeCoverageMetrics, matchesCoverageFilter } from '../coverageMetricsHelper';
import { fetchAllAnalyticsData } from '../components/analytics/analyticsHelper';
import { buildMatchWaterfalls } from '../mapper';
import { fetchFcmLiveData, FcmDeliveryDay, ProfileRow } from '../fcmLiveData';
import type { WaterfallTraceRow } from '../waterfallTraceHelper';
import { groupWaterfallsByWeekAndCompetition } from '../grouping';
import type { ChannelLookupMap } from '../mapperHelper';
import type { DbFootballShort } from '../components/ShortsPipelineView';

interface TelemetryStateRow {
  key: string;
  payload: TelemetryPayload;
}

interface WorkerEventTraceRow extends WaterfallTraceRow {
  id?: number;
  action?: string;
  level?: string;
  subsystem?: string;
  message?: string;
}

export function useTelemetryDashboard() {
  const [data, setData] = useState<TelemetryPayload | null>(null);
  const [dbFinishedMatches, setDbFinishedMatches] = useState<DbFinishedMatch[]>([]);
  const [dbShorts, setDbShorts] = useState<DbFootballShort[]>([]);
  const [waterfallTraces, setWaterfallTraces] = useState<WaterfallTraceRow[]>([]);
  const [channelLookup, setChannelLookup] = useState<ChannelLookupMap>({});
  const [notifications, setNotifications] = useState<NotificationsPayload | null>(null);
  const [audience, setAudience] = useState<AudiencePayload | null>(null);
  const [fcmDelivery, setFcmDelivery] = useState<FcmDeliveryDay[]>([]);
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [analyticsEvents, setAnalyticsEvents] = useState<UserAnalyticsEvent[]>([]);
  const [appSessions, setAppSessions] = useState<AppSessionItem[]>([]);
  const [totalAnalyticsCount, setTotalAnalyticsCount] = useState<number>(0);
  const [totalSessionsCount, setTotalSessionsCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isClearingLogs, setIsClearingLogs] = useState(false);
  const [authStatus, setAuthStatus] = useState<'checking' | 'authorized' | 'unauthorized'>('checking');
  const [authError, setAuthError] = useState<string | null>(null);
  const [rateLimitNotice, setRateLimitNotice] = useState<string | null>(null);
  const [autoRefreshInterval, setAutoRefreshInterval] = useState(60);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<CoverageFilterType>('ALL');
  const [seasonFilter, setSeasonFilter] = useState<SeasonFilterType>('2026');
  const [isSeasonLoading, setIsSeasonLoading] = useState(false);

  const handleSeasonChange = (nextSeason: SeasonFilterType) => {
    if (nextSeason === seasonFilter) return;
    setIsSeasonLoading(true);
    setSeasonFilter(nextSeason);
  };

  const fetchTelemetry = useCallback(async () => {
    setIsRefreshing(true);
    setRateLimitNotice(null);
    try {
      let telemetryPayload: TelemetryPayload | null = null;
      try {
        let rows: TelemetryStateRow[];
        try {
          rows = await adminReadTable<TelemetryStateRow>('telemetry_state', 5);
        } catch (primaryErr: unknown) {
          if (await probeTailscaleAdminGateway()) {
            rows = await adminReadTable<TelemetryStateRow>('telemetry_state', 5);
          } else {
            throw primaryErr;
          }
        }
        setAuthStatus('authorized');
        setAuthError(null);
        const match = rows.find((r) => r.key === 'telemetry');
        if (match) { telemetryPayload = match.payload; setData(telemetryPayload); }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Admin authentication required.';
        const lower = msg.toLowerCase();
        if (lower.includes('429') || lower.includes('too many') || lower.includes('rate')) {
          setRateLimitNotice('Telemetry refresh rate limit reached — retrying automatically on next cycle.');
          return;
        }
        setAuthStatus('unauthorized');
        setAuthError(msg);
        return;
      }

      const extraIds = Array.from(
        new Set<string>(
          (telemetryPayload?.events || [])
            .map((ev) => (ev.match_id ? String(ev.match_id) : ''))
            .filter(Boolean),
        ),
      );

      const [seasonMatches, channelsRes, analyticsData, rawWorkerEvents, fcmLive] = await Promise.all([
        fetchFinishedMatchesBySeason(seasonFilter, extraIds),
        fetchTelemetryChannels(),
        fetchAllAnalyticsData(),
        adminReadTable<WorkerEventTraceRow>('worker_events', 400).catch(() => []),
        fetchFcmLiveData(),
      ]);

      setDbFinishedMatches(seasonMatches);
      setChannelLookup(channelsRes.channelLookup);
      if (channelsRes.shortRows) setDbShorts(channelsRes.shortRows as unknown as DbFootballShort[]);
      setNotifications(fcmLive.notifications);
      setAudience(fcmLive.audience);
      setFcmDelivery(fcmLive.delivery);
      setProfiles(fcmLive.profiles);
      setAnalyticsEvents(analyticsData.events);
      setTotalAnalyticsCount(analyticsData.totalAnalyticsCount);
      setAppSessions(analyticsData.appSessions);
      setTotalSessionsCount(analyticsData.totalSessionsCount);
      setWaterfallTraces(
        rawWorkerEvents.filter((row) => row.action === 'WATERFALL_TRACE').slice(0, 250),
      );
      const nonWaterfallEvents = rawWorkerEvents
        .filter((row) => row.action !== 'WATERFALL_TRACE' && row.message)
        .map((row) => ({
          id: typeof row.id === 'number' ? row.id : undefined,
          pipeline: row.subsystem,
          subsystem: row.subsystem,
          event_text: row.message || '',
          level: row.level || 'INFO',
          timestamp: row.timestamp,
        }));
      if (nonWaterfallEvents.length > 0) {
        setData((prev) => {
          const base = prev || telemetryPayload;
          if (!base) return prev;
          const existingTexts = new Set((base.events || []).map((e) => e.event_text));
          const merged = [
            ...(base.events || []),
            ...nonWaterfallEvents.filter((e) => !existingTexts.has(e.event_text)),
          ];
          return { ...base, events: merged };
        });
      }
    } catch (err) {
      console.error('Failed to load telemetry state:', err);
    } finally {
      setIsRefreshing(false);
      setIsLoading(false);
      setIsSeasonLoading(false);
    }
  }, [seasonFilter]);

  useEffect(() => {
    const initTimer = setTimeout(() => {
      void fetchTelemetry();
    }, 0);
    if (autoRefreshInterval <= 0) {
      return () => clearTimeout(initTimer);
    }
    const interval = setInterval(() => void fetchTelemetry(), autoRefreshInterval * 1000);
    return () => {
      clearTimeout(initTimer);
      clearInterval(interval);
    };
  }, [fetchTelemetry, autoRefreshInterval]);

  const handleClearLogs = async () => {
    if (!window.confirm('Clear all telemetry events from the live log stream?')) return;
    setIsClearingLogs(true);
    try {
      await adminClearTelemetry();
      if (data) setData({ ...data, events: [] });
      setWaterfallTraces([]);
    } catch (err: unknown) {
      setRateLimitNotice(err instanceof Error ? err.message : 'Failed to clear telemetry logs.');
    } finally {
      setIsClearingLogs(false);
    }
  };

  const waterfalls: MatchWaterfall[] = useMemo(
    () => buildMatchWaterfalls(data?.events || [], dbFinishedMatches, channelLookup, waterfallTraces),
    [data, dbFinishedMatches, channelLookup, waterfallTraces],
  );
  const coverageMetrics = useMemo(() => computeCoverageMetrics(waterfalls), [waterfalls]);
  const filteredWaterfalls = useMemo(() => {
    return waterfalls.filter((wf) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch = !searchQuery || wf.title.toLowerCase().includes(q) || wf.matchId.includes(searchQuery);
      return matchesSearch && matchesCoverageFilter(wf, statusFilter);
    });
  }, [waterfalls, searchQuery, statusFilter]);
  const groupedWaterfalls = useMemo(
    () => groupWaterfallsByWeekAndCompetition(filteredWaterfalls),
    [filteredWaterfalls],
  );

  const liveMatchesCount = useMemo(() => {
    if (!data?.events) return 0;
    const liveSet = new Set<string>();
    for (const ev of data.events) {
      if (ev.attributes?.status && ['IN_PLAY', 'PAUSED', 'LIVE'].includes(String(ev.attributes.status))) {
        const id = String(ev.match_id || ev.attributes.id || '');
        if (id) liveSet.add(id);
      }
    }
    return liveSet.size;
  }, [data]);

  return {
    data,
    dbShorts,
    channelLookup,
    notifications,
    audience,
    fcmDelivery,
    profiles,
    analyticsEvents,
    appSessions,
    totalAnalyticsCount,
    totalSessionsCount,
    isLoading,
    isRefreshing,
    isClearingLogs,
    authStatus,
    authError,
    rateLimitNotice,
    autoRefreshInterval,
    setAutoRefreshInterval,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    seasonFilter,
    handleSeasonChange,
    isSeasonLoading,
    fetchTelemetry,
    handleClearLogs,
    waterfalls,
    coverageMetrics,
    filteredWaterfalls,
    groupedWaterfalls,
    unlinkedCount: coverageMetrics.unlinkedCount,
    liveMatchesCount,
  };
}
