'use client';

import { useState, useEffect, useCallback } from 'react';
import { adminClearTelemetry, adminReadTable } from '@/lib/api-gateway';
import type { TelemetryPayload, NotificationsPayload, AudiencePayload, AppSessionItem, UserAnalyticsEvent, DbFinishedMatch, CoverageFilterType, SeasonFilterType } from '../types';
import { fetchFinishedMatchesBySeason, fetchTelemetryChannels } from '../coverageMetricsHelper';
import { fetchAllAnalyticsData } from '../components/analytics/analyticsHelper';
import { fetchFcmLiveData, FcmDeliveryDay, ProfileRow } from '../fcmLiveData';
import type { WaterfallTraceRow } from '../waterfallTraceHelper';
import type { ChannelLookupMap } from '../mapperHelper';
import type { DbFootballShort } from '../components/ShortsPipelineView';
import {
  collectEventMatchIds,
  isRateLimitMessage,
  mergeLogEvents,
  readTelemetryStateRows,
  toLogEvents,
  type WorkerEventTraceRow,
} from './telemetryDashboardHelpers';
import { useWaterfallViews } from './useWaterfallViews';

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
        const rows = await readTelemetryStateRows();
        setAuthStatus('authorized');
        setAuthError(null);
        const match = rows.find((r) => r.key === 'telemetry');
        if (match) { telemetryPayload = match.payload; setData(telemetryPayload); }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Admin authentication required.';
        if (isRateLimitMessage(msg)) {
          setRateLimitNotice('Telemetry refresh rate limit reached — retrying automatically on next cycle.');
          return;
        }
        setAuthStatus('unauthorized');
        setAuthError(msg);
        return;
      }

      const extraIds = collectEventMatchIds(telemetryPayload);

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
      setWaterfallTraces(rawWorkerEvents.filter((row) => row.action === 'WATERFALL_TRACE').slice(0, 250));
      const logEvents = toLogEvents(rawWorkerEvents);
      if (logEvents.length > 0) setData((prev) => mergeLogEvents(prev || telemetryPayload, logEvents) ?? prev);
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

  const views = useWaterfallViews({ data, dbFinishedMatches, channelLookup, waterfallTraces, searchQuery, statusFilter });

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
    ...views,
  };
}
