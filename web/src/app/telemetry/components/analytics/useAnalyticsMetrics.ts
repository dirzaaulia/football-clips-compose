import { useMemo, useState } from 'react';
import { AppSessionItem, UserAnalyticsEvent } from '../../types';
import { PlatformTab } from './PlatformSwitch';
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

export function useAnalyticsMetrics({ events, appSessions, totalAnalyticsCount, totalSessionsCount }: Inputs) {
  const [platformTab, setPlatformTab] = useState<PlatformTab>('all');
  const [excludeMyDevice, setExcludeMyDevice] = useState(false);
  const [includeHeartbeats, setIncludeHeartbeats] = useState(true);
  const [myDeviceId] = useState<string | null>(readMyDeviceId);
  const hide = excludeMyDevice && myDeviceId;

  const effectiveSessions = useMemo(() => (hide ? appSessions.filter((s) => s.device_id !== myDeviceId) : appSessions), [appSessions, hide, myDeviceId]);
  const effectiveEvents = useMemo(() => (hide ? events.filter((e) => e.device_id !== myDeviceId) : events), [events, hide, myDeviceId]);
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
    platformTab, setPlatformTab, excludeMyDevice, setExcludeMyDevice: () => setExcludeMyDevice((v) => !v),
    includeHeartbeats, toggleHeartbeats: () => setIncludeHeartbeats((v) => !v),
    myDeviceId, filteredEvents, filteredSessions, enrichedSessions, metrics, counts, topVersions,
  };
}
