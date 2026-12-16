'use client';

import React, { useState } from 'react';
import { Clock, PlayCircle, TrendingDown, Users } from 'lucide-react';
import { UserAnalyticsEvent, AppSessionItem } from '../types';
import { AnalyticsFunnel } from './analytics/AnalyticsFunnel';
import { SessionJourneyExplorer } from './analytics/SessionJourneyExplorer';
import { DeviceLocationTable } from './analytics/DeviceLocationTable';
import { CrashReportsPanel } from './analytics/CrashesAndRevenuePanel';
import { AdMonetizationDeck } from './analytics/AdMonetizationDeck';
import { PremiumFunnelDeck } from './analytics/PremiumFunnelDeck';
import { KpiTile, KpiTileSkeleton } from './analytics/KpiTile';
import { PlatformSwitch } from './analytics/PlatformSwitch';
import { RangeSwitch } from './analytics/RangeSwitch';
import { AnalyticsSection, AnalyticsSectionNav } from './analytics/AnalyticsSectionNav';
import { OverviewBreakdown } from './analytics/OverviewBreakdown';
import { useAnalyticsMetrics } from './analytics/useAnalyticsMetrics';
import { formatDuration } from './analytics/analyticsHelper';

interface AnalyticsPipelineViewProps {
  events: UserAnalyticsEvent[];
  appSessions?: AppSessionItem[];
  totalAnalyticsCount?: number;
  totalSessionsCount?: number;
  isLoading?: boolean;
}

type AnalyticsState = ReturnType<typeof useAnalyticsMetrics>;

function KpiRow({ a, loading }: { a: AnalyticsState; loading: boolean }) {
  const m = a.metrics;
  if (loading) {
    return <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{[0, 1, 2, 3].map((i) => <KpiTileSkeleton key={i} />)}</div>;
  }
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <KpiTile label="Active today" value={String(m.dau)} hint={`${m.wau} week · ${m.mau} month`} icon={Users} tone="ok" />
      <KpiTile label="Avg session" value={formatDuration(m.avgDurationSec)} hint={`${m.avgSteps} actions each`} icon={Clock} tone="info" />
      <KpiTile label="Play rate" value={`${m.playConversionPct}%`} hint={`${m.matchClickPct}% open a match`} icon={PlayCircle} tone="ok" />
      <KpiTile label="Bounce" value={`${m.bounceRatePct}%`} hint={`${a.enrichedSessions.length.toLocaleString()} sessions`} icon={TrendingDown} tone="warn" />
    </div>
  );
}

function Toolbar({ a }: { a: AnalyticsState }) {
  return (
    <div className="flex flex-col lg:flex-row gap-3 bg-[#121316] border border-white/10 rounded-2xl p-3">
      <div className="lg:w-72 shrink-0">
        <RangeSwitch value={a.range} onChange={a.setRange} />
      </div>
      <div className="flex-1 min-w-0">
        <PlatformSwitch
          value={a.platformTab}
          onChange={a.setPlatformTab}
          counts={a.counts}
          excludeMine={a.excludeMyDevice}
          onToggleExclude={a.setExcludeMyDevice}
        />
      </div>
    </div>
  );
}

function SectionBody({ section, a, loading }: { section: AnalyticsSection; a: AnalyticsState; loading: boolean }) {
  if (section === 'overview') {
    const markets = a.metrics.topCountries.slice(0, 5).map(({ country, count }) => ({ label: country, count }));
    const versions = a.topVersions.map(([version, count]) => ({ label: `v${version}`, count }));
    return (
      <div className="space-y-4">
        <KpiRow a={a} loading={loading} />
        <AnalyticsFunnel events={a.filteredEvents} appSessions={a.filteredSessions} />
        <OverviewBreakdown markets={markets} versions={versions} />
      </div>
    );
  }
  if (section === 'sessions') {
    return loading ? (
      <div className="h-64 rounded-2xl bg-[#121316] border border-white/10 animate-pulse" />
    ) : (
      <SessionJourneyExplorer sessions={a.enrichedSessions} includeHeartbeats={a.includeHeartbeats} onToggleHeartbeats={a.toggleHeartbeats} />
    );
  }
  if (section === 'revenue') {
    return (
      <div className="space-y-4">
        <AdMonetizationDeck events={a.filteredEvents} />
        <PremiumFunnelDeck events={a.filteredEvents} />
      </div>
    );
  }
  if (section === 'health') return <CrashReportsPanel />;
  return <DeviceLocationTable appSessions={a.filteredSessions} events={a.filteredEvents} myDeviceId={a.myDeviceId} />;
}

export function AnalyticsPipelineView({
  events,
  appSessions = [],
  totalAnalyticsCount = 0,
  totalSessionsCount = 0,
  isLoading = false,
}: AnalyticsPipelineViewProps) {
  const [section, setSection] = useState<AnalyticsSection>('overview');
  const a = useAnalyticsMetrics({ events, appSessions, totalAnalyticsCount, totalSessionsCount });
  const loading = isLoading && a.enrichedSessions.length === 0;
  return (
    <div className="space-y-4">
      <Toolbar a={a} />
      <AnalyticsSectionNav value={section} onChange={setSection} />
      <SectionBody section={section} a={a} loading={loading} />
    </div>
  );
}
