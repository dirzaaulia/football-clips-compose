import { useMemo, useState } from 'react';
import { AppSessionItem, UserAnalyticsEvent } from '../../types';
import { PlatformTab } from './PlatformSwitch';
import { AnalyticsRange, RANGE_MS } from './RangeSwitch';
import { buildEnrichedSessions, computeIndustryMetrics } from './analyticsHelper';

interface Inputs {
  events: UserAnalyticsEvent[];
  appSessions: AppSessionItem[];
  totalAnalyticsCount: number;
  totalSessionsCount: number;
}

function readMyDeviceId(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('fc_device_id') || localStorage.getItem('fc-telemetry-device-id');
}

function countPlatforms(events: UserAnalyticsEvent[], sessionCount: number, totalSessions: number, totalAnalytics: number) {
  const androidEvents = events.filter((e) => e.platform === 'android').length;
  const webEvents = events.filter((e) => e.platform === 'web').length;
  const android = Math.max(totalSessions, sessionCount) + androidEvents;
  const web = Math.max(webEvents, totalAnalytics - androidEvents);
  return { all: android + web, android, web };
}

function countVersions(sessions: AppSessionItem[]): [string, number][] {
  const byVersion = new Map<string, number>();
  for (const s of sessions) {
    const v = s.app_version || 'unknown';
    byVersion.set(v, (byVersion.get(v) || 0) + 1);
  }
  return Array.from(byVersion.entries()).sort((x, y) => y[1] - x[1]).slice(0, 4);
}

function useScopedData({ events, appSessions }: Pick<Inputs, 'events' | 'appSessions'>, range: AnalyticsRange, hiddenDeviceId: string | null) {
  const [nowMs] = useState(() => Date.now());
  const keep = (iso: string, deviceId?: string | null) =>
    (RANGE_MS[range] === Infinity || nowMs - Date.parse(iso) <= RANGE_MS[range]) && !(hiddenDeviceId && deviceId === hiddenDeviceId);
  const sessions = useMemo(
    () => appSessions.filter((s) => keep(s.created_at, s.device_id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [appSessions, hiddenDeviceId, range, nowMs],
  );
  const scopedEvents = useMemo(
    () => events.filter((e) => keep(e.created_at, e.device_id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [events, hiddenDeviceId, range, nowMs],
  );
  return { sessions, scopedEvents };
}

export function useAnalyticsMetrics({ events, appSessions, totalAnalyticsCount, totalSessionsCount }: Inputs) {
  const [platformTab, setPlatformTab] = useState<PlatformTab>('all');
  const [range, setRange] = useState<AnalyticsRange>('all');
  const [excludeMyDevice, setExcludeMyDevice] = useState(false);
  const [includeHeartbeats, setIncludeHeartbeats] = useState(true);
  const [myDeviceId] = useState<string | null>(readMyDeviceId);
  const hide = excludeMyDevice && !!myDeviceId;

  const { sessions: effectiveSessions, scopedEvents: effectiveEvents } = useScopedData({ events, appSessions }, range, hide ? myDeviceId : null);
  const filteredEvents = useMemo(
    () => (platformTab === 'all' ? effectiveEvents : effectiveEvents.filter((e) => e.platform === platformTab)),
    [effectiveEvents, platformTab],
  );
  const filteredSessions = useMemo(() => (platformTab === 'web' ? [] : effectiveSessions), [effectiveSessions, platformTab]);
  const enrichedSessions = useMemo(
    () => buildEnrichedSessions(filteredEvents, filteredSessions, includeHeartbeats && platformTab !== 'web'),
    [filteredEvents, filteredSessions, includeHeartbeats, platformTab],
  );
  const metrics = useMemo(() => computeIndustryMetrics(enrichedSessions, filteredSessions), [enrichedSessions, filteredSessions]);

  const counts = useMemo(
    () => countPlatforms(effectiveEvents, appSessions.length, totalSessionsCount, totalAnalyticsCount),
    [effectiveEvents, appSessions.length, totalSessionsCount, totalAnalyticsCount],
  );
  const topVersions = useMemo(() => countVersions(effectiveSessions), [effectiveSessions]);

  return {
    platformTab, setPlatformTab, range, setRange, excludeMyDevice, setExcludeMyDevice: () => setExcludeMyDevice((v) => !v),
    includeHeartbeats, toggleHeartbeats: () => setIncludeHeartbeats((v) => !v),
    myDeviceId, filteredEvents, filteredSessions, enrichedSessions, metrics, counts, topVersions,
  };
}
