'use client';

import React from 'react';
import { Clock, MapPin, PlayCircle, TrendingDown, Users } from 'lucide-react';
import { UserAnalyticsEvent, AppSessionItem } from '../types';
import { AnalyticsFunnel } from './analytics/AnalyticsFunnel';
import { SessionJourneyExplorer } from './analytics/SessionJourneyExplorer';
import { DeviceLocationTable } from './analytics/DeviceLocationTable';
import { CrashesAndRevenuePanel } from './analytics/CrashesAndRevenuePanel';
import { KpiTile, KpiTileSkeleton } from './analytics/KpiTile';
import { PlatformSwitch } from './analytics/PlatformSwitch';
import { useAnalyticsMetrics } from './analytics/useAnalyticsMetrics';
import { formatDuration } from './analytics/analyticsHelper';

interface AnalyticsPipelineViewProps {
  events: UserAnalyticsEvent[];
  appSessions?: AppSessionItem[];
  totalAnalyticsCount?: number;
  totalSessionsCount?: number;
  isLoading?: boolean;
}

function ChipLine({ icon, items }: { icon?: React.ReactNode; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {icon}
      {items.map((text) => (
        <span key={text} className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-xs text-white/75">
          {text}
        </span>
      ))}
    </div>
  );
}

type Metrics = ReturnType<typeof useAnalyticsMetrics>['metrics'];

function KpiRow({ metrics: m, sessionCount, loading }: { metrics: Metrics; sessionCount: number; loading: boolean }) {
  if (loading) {
    return <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{[0, 1, 2, 3].map((i) => <KpiTileSkeleton key={i} />)}</div>;
  }
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <KpiTile label="Active today" value={String(m.dau)} hint={`${m.wau} week · ${m.mau} month`} icon={Users} tone="ok" />
      <KpiTile label="Avg session" value={formatDuration(m.avgDurationSec)} hint={`${m.avgSteps} actions each`} icon={Clock} tone="info" />
      <KpiTile label="Play rate" value={`${m.playConversionPct}%`} hint={`${m.matchClickPct}% open a match`} icon={PlayCircle} tone="ok" />
      <KpiTile label="Bounce" value={`${m.bounceRatePct}%`} hint={`${sessionCount.toLocaleString()} sessions`} icon={TrendingDown} tone="warn" />
    </div>
  );
}

type AnalyticsState = ReturnType<typeof useAnalyticsMetrics>;

function AnalyticsHeader({ a, loading }: { a: AnalyticsState; loading: boolean }) {
  const m = a.metrics;
  return (
    <div className="bg-[#121316] border border-white/10 rounded-2xl p-4 space-y-4">
      <PlatformSwitch
        value={a.platformTab}
        onChange={a.setPlatformTab}
        counts={a.counts}
        excludeMine={a.excludeMyDevice}
        onToggleExclude={a.setExcludeMyDevice}
      />
      <KpiRow metrics={m} sessionCount={a.enrichedSessions.length} loading={loading} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ChipLine
          icon={<MapPin className="w-3.5 h-3.5 text-white/50" aria-hidden="true" />}
          items={m.topCountries.slice(0, 4).map(({ country, count }) => `${country} ${count}`)}
        />
        <ChipLine items={a.topVersions.map(([version, count]) => `v${version} ${count}`)} />
      </div>
    </div>
  );
}

export function AnalyticsPipelineView({
  events,
  appSessions = [],
  totalAnalyticsCount = 0,
  totalSessionsCount = 0,
  isLoading = false,
}: AnalyticsPipelineViewProps) {
  const a = useAnalyticsMetrics({ events, appSessions, totalAnalyticsCount, totalSessionsCount });
  const loading = isLoading && a.enrichedSessions.length === 0;

  return (
    <div className="space-y-5">
      <AnalyticsHeader a={a} loading={loading} />

      {loading ? (
        <div className="h-64 rounded-2xl bg-[#121316] border border-white/10 animate-pulse" />
      ) : (
        <SessionJourneyExplorer sessions={a.enrichedSessions} includeHeartbeats={a.includeHeartbeats} onToggleHeartbeats={a.toggleHeartbeats} />
      )}
      <CrashesAndRevenuePanel events={a.filteredEvents} />
      <AnalyticsFunnel events={a.filteredEvents} appSessions={a.filteredSessions} />
      <DeviceLocationTable appSessions={a.filteredSessions} events={a.filteredEvents} myDeviceId={a.myDeviceId} />
    </div>
  );
}
