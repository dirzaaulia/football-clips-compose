import { database } from '@/lib/database';
import { AppSessionItem, UserAnalyticsEvent } from '../../types';

export interface EnrichedSession {
  sessionId: string;
  platform: string;
  deviceId: string;
  deviceName?: string;
  appVersion?: string;
  country?: string;
  city?: string;
  startTime: string;
  endTime: string;
  durationSec: number;
  events: UserAnalyticsEvent[];
  isHeartbeatOnly: boolean;
  hasVideoPlay: boolean;
  hasYouTubeTap: boolean;
  hasMatchClick: boolean;
  isBounce: boolean;
}

export interface IndustryAnalyticsMetrics {
  dau: number;
  wau: number;
  mau: number;
  totalDevices: number;
  avgDurationSec: number;
  avgSteps: number;
  playConversionPct: number;
  matchClickPct: number;
  bounceRatePct: number;
  topCountries: { country: string; count: number }[];
}

async function fetchPaginatedTable<T>(
  table: string,
  orderCol: string,
  maxRows: number,
): Promise<{ rows: T[]; count: number }> {
  const pageSize = 1000;
  let rows: T[] = [];
  let totalCount = 0;
  let offset = 0;

  while (offset < maxRows) {
    const { data, count, error } = await database
      .from(table)
      .select('*', offset === 0 ? { count: 'exact' } : undefined)
      .order(orderCol, { ascending: false })
      .range(offset, offset + pageSize - 1);

    if (offset === 0 && typeof count === 'number') totalCount = count;
    if (error || !data || data.length === 0) break;
    rows = rows.concat(data as T[]);
    if (data.length < pageSize) break;
    offset += pageSize;
  }
  return { rows, count: totalCount || rows.length };
}

export async function fetchAllAnalyticsData() {
  const [evRes, sessRes] = await Promise.all([
    fetchPaginatedTable<UserAnalyticsEvent>('user_analytics_events', 'created_at', 10000),
    fetchPaginatedTable<AppSessionItem>('app_sessions', 'last_active', 5000),
  ]);
  return {
    events: evRes.rows,
    totalAnalyticsCount: evRes.count,
    appSessions: sessRes.rows,
    totalSessionsCount: sessRes.count,
  };
}

export function buildEnrichedSessions(
  events: UserAnalyticsEvent[],
  appSessions: AppSessionItem[],
  includeHeartbeats: boolean,
): EnrichedSession[] {
  const deviceMeta = new Map<string, AppSessionItem>();
  for (const s of appSessions) {
    if (s.device_id) deviceMeta.set(s.device_id, s);
  }

  const sessionMap = new Map<string, UserAnalyticsEvent[]>();
  const devicesWithEvents = new Set<string>();

  for (const ev of events) {
    if (ev.device_id) devicesWithEvents.add(ev.device_id);
    const sId = (ev.payload?.session_id as string) || ev.device_id || `legacy-${ev.platform}-${ev.id}`;
    if (!sessionMap.has(sId)) sessionMap.set(sId, []);
    sessionMap.get(sId)!.push(ev);
  }

  const result: EnrichedSession[] = [];
  for (const [sId, rawEvs] of sessionMap.entries()) {
    const sorted = [...rawEvs].sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
    );
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    const devId = first.device_id || first.user_id || 'anonymous';
    const meta = deviceMeta.get(devId);
    const dur = Math.max(
      0,
      Math.round((new Date(last.created_at).getTime() - new Date(first.created_at).getTime()) / 1000),
    );
    const appVer = sorted.find((e) => e.payload?.app_version)?.payload?.app_version as string | undefined;

    result.push({
      sessionId: sId,
      platform: first.platform || meta?.platform || 'android',
      deviceId: devId,
      deviceName: first.device_name || meta?.device_name || undefined,
      appVersion: appVer || meta?.app_version || undefined,
      country: first.country || meta?.country || undefined,
      city: first.city || meta?.city || undefined,
      startTime: first.created_at,
      endTime: last.created_at,
      durationSec: dur,
      events: sorted,
      isHeartbeatOnly: false,
      hasVideoPlay: sorted.some((e) => e.event_name === 'video_play'),
      hasYouTubeTap: sorted.some((e) => e.event_name === 'watch_on_youtube'),
      hasMatchClick: sorted.some((e) => e.event_name === 'match_click' || e.event_name === 'match_view'),
      isBounce: sorted.length <= 1,
    });
  }

  if (includeHeartbeats) {
    for (const s of appSessions) {
      if (s.device_id && !devicesWithEvents.has(s.device_id)) {
        const ts = s.last_active || s.created_at;
        result.push({
          sessionId: `hb_${s.device_id}`,
          platform: s.platform || 'android',
          deviceId: s.device_id,
          deviceName: s.device_name || undefined,
          appVersion: s.app_version,
          country: s.country || undefined,
          city: s.city || undefined,
          startTime: ts,
          endTime: ts,
          durationSec: 0,
          events: [{
            id: 0,
            event_name: 'device_heartbeat',
            device_id: s.device_id,
            platform: s.platform || 'android',
            payload: { app_version: s.app_version },
            created_at: ts,
          }],
          isHeartbeatOnly: true,
          hasVideoPlay: false,
          hasYouTubeTap: false,
          hasMatchClick: false,
          isBounce: false,
        });
      }
    }
  }

  return result.sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());
}

export function computeIndustryMetrics(
  sessions: EnrichedSession[],
  appSessions: AppSessionItem[],
): IndustryAnalyticsMetrics {
  const now = Date.now();
  const dayMs = 86_400_000;
  const dauSet = new Set<string>();
  const wauSet = new Set<string>();
  const mauSet = new Set<string>();
  const allSet = new Set<string>();
  const countryCounts = new Map<string, number>();

  const recordDevice = (devId: string, ts: string, country?: string | null) => {
    if (!devId) return;
    allSet.add(devId);
    const age = now - new Date(ts).getTime();
    if (age <= dayMs) dauSet.add(devId);
    if (age <= 7 * dayMs) wauSet.add(devId);
    if (age <= 30 * dayMs) mauSet.add(devId);
    if (country) countryCounts.set(country, (countryCounts.get(country) || 0) + 1);
  };

  for (const s of appSessions) recordDevice(s.device_id, s.last_active || s.created_at, s.country);
  for (const s of sessions) recordDevice(s.deviceId, s.startTime, s.country);

  const eventSessions = sessions.filter((s) => !s.isHeartbeatOnly);
  const n = eventSessions.length;
  const avgDurationSec = n > 0 ? Math.round(eventSessions.reduce((a, b) => a + b.durationSec, 0) / n) : 0;
  const avgSteps = n > 0 ? Number((eventSessions.reduce((a, b) => a + b.events.length, 0) / n).toFixed(1)) : 0;
  const plays = eventSessions.filter((s) => s.hasVideoPlay || s.hasYouTubeTap).length;
  const clicks = eventSessions.filter((s) => s.hasMatchClick).length;
  const bounces = eventSessions.filter((s) => s.isBounce).length;

  return {
    dau: dauSet.size,
    wau: wauSet.size,
    mau: mauSet.size,
    totalDevices: allSet.size,
    avgDurationSec,
    avgSteps,
    playConversionPct: n > 0 ? Number(((plays / n) * 100).toFixed(1)) : 0,
    matchClickPct: n > 0 ? Number(((clicks / n) * 100).toFixed(1)) : 0,
    bounceRatePct: n > 0 ? Number(((bounces / n) * 100).toFixed(1)) : 0,
    topCountries: Array.from(countryCounts.entries())
      .map(([country, count]) => ({ country, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6),
  };
}

export function formatDuration(sec: number): string {
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${s}s`;
}

export function formatWibDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-GB', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }) + ' WIB';
  } catch {
    return iso;
  }
}

export function formatRelativeAge(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}
