'use client';

import React, { useMemo, useState, useEffect } from 'react';
import {
  BarChart3,
  Smartphone,
  Globe,
  Users,
  EyeOff,
  Eye,
  Clock,
  PlayCircle,
  TrendingDown,
  MapPin,
} from 'lucide-react';
import { UserAnalyticsEvent, AppSessionItem } from '../types';
import { AnalyticsFunnel } from './analytics/AnalyticsFunnel';
import { SessionJourneyExplorer } from './analytics/SessionJourneyExplorer';
import { DeviceLocationTable } from './analytics/DeviceLocationTable';
import { CrashesAndRevenuePanel } from './analytics/CrashesAndRevenuePanel';
import {
  buildEnrichedSessions,
  computeIndustryMetrics,
  formatDuration,
} from './analytics/analyticsHelper';

interface AnalyticsPipelineViewProps {
  events: UserAnalyticsEvent[];
  appSessions?: AppSessionItem[];
  totalAnalyticsCount?: number;
  totalSessionsCount?: number;
  isLoading?: boolean;
}

export function AnalyticsPipelineView({
  events,
  appSessions = [],
  totalAnalyticsCount = 0,
  totalSessionsCount = 0,
  isLoading = false,
}: AnalyticsPipelineViewProps) {
  const [platformTab, setPlatformTab] = useState<'all' | 'android' | 'web'>('all');
  const [excludeMyDevice, setExcludeMyDevice] = useState(false);
  const [includeHeartbeats, setIncludeHeartbeats] = useState(true);
  const [myDeviceId, setMyDeviceId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const devId = localStorage.getItem('fc_device_id') || localStorage.getItem('fc-telemetry-device-id');
      if (devId) setMyDeviceId(devId);
    }
  }, []);

  const effectiveSessions = useMemo(() => {
    if (!excludeMyDevice || !myDeviceId) return appSessions;
    return appSessions.filter((s) => s.device_id !== myDeviceId);
  }, [appSessions, excludeMyDevice, myDeviceId]);

  const effectiveEvents = useMemo(() => {
    if (!excludeMyDevice || !myDeviceId) return events;
    return events.filter((e) => e.device_id !== myDeviceId);
  }, [events, excludeMyDevice, myDeviceId]);

  const filteredEvents = useMemo(() => {
    if (platformTab === 'android') return effectiveEvents.filter((e) => e.platform === 'android');
    if (platformTab === 'web') return effectiveEvents.filter((e) => e.platform === 'web');
    return effectiveEvents;
  }, [effectiveEvents, platformTab]);

  const filteredSessions = useMemo(() => {
    if (platformTab === 'web') return [];
    return effectiveSessions;
  }, [effectiveSessions, platformTab]);

  const enrichedSessions = useMemo(
    () => buildEnrichedSessions(filteredEvents, filteredSessions, includeHeartbeats && platformTab !== 'web'),
    [filteredEvents, filteredSessions, includeHeartbeats, platformTab],
  );

  const metrics = useMemo(
    () => computeIndustryMetrics(enrichedSessions, filteredSessions),
    [enrichedSessions, filteredSessions],
  );

  const stats = useMemo(() => {
    const androidEvCount = effectiveEvents.filter((e) => e.platform === 'android').length;
    const webEvCount = effectiveEvents.filter((e) => e.platform === 'web').length;
    const realAndroidTotal = Math.max(totalSessionsCount, appSessions.length) + androidEvCount;
    const realWebTotal = Math.max(webEvCount, totalAnalyticsCount - androidEvCount);
    const totalAggregate = realAndroidTotal + realWebTotal;

    const versionCounts = new Map<string, number>();
    for (const s of effectiveSessions) {
      const v = s.app_version || '3.0.1';
      versionCounts.set(v, (versionCounts.get(v) || 0) + 1);
    }
    const topVersions = Array.from(versionCounts.entries())
      .map(([version, count]) => ({ version, count }))
      .sort((a, b) => b.count - a.count);

    return { realAndroidTotal, realWebTotal, totalAggregate, topVersions };
  }, [effectiveEvents, effectiveSessions, totalSessionsCount, totalAnalyticsCount, appSessions.length]);

  return (
    <div className="space-y-5">
      {/* Industry Telemetry KPI Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            <button
              onClick={() => setPlatformTab('all')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition shrink-0 ${
                platformTab === 'all'
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>All ({stats.totalAggregate.toLocaleString()})</span>
            </button>

            <button
              onClick={() => setPlatformTab('android')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition shrink-0 ${
                platformTab === 'android'
                  ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Android ({stats.realAndroidTotal.toLocaleString()})</span>
            </button>

            <button
              onClick={() => setPlatformTab('web')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition shrink-0 ${
                platformTab === 'web'
                  ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Web ({stats.realWebTotal.toLocaleString()})</span>
            </button>
          </div>

          <button
            onClick={() => setExcludeMyDevice((prev) => !prev)}
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition border shrink-0 ${
              excludeMyDevice
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 border-slate-700'
            }`}
          >
            {excludeMyDevice ? <EyeOff className="w-3.5 h-3.5 text-amber-400" /> : <Eye className="w-3.5 h-3.5 text-slate-400" />}
            <span>{excludeMyDevice ? 'Excluding You' : 'Exclude My Device'}</span>
          </button>
        </div>

        {/* 4 Industry Engagement & Active User Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-3 space-y-1">
            <p className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">Active Devices (DAU / WAU / MAU)</p>
            <div className="flex items-center gap-1.5">
              <Users className="w-4 h-4 text-purple-400 shrink-0" />
              <p className="text-sm sm:text-base font-bold font-mono text-purple-300">
                {metrics.dau} <span className="text-slate-500">/</span> {metrics.wau} <span className="text-slate-500">/</span> {metrics.mau}
              </p>
            </div>
            <p className="text-[10px] font-mono text-slate-500">{metrics.totalDevices} total distinct devices</p>
          </div>

          <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-3 space-y-1">
            <p className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">Avg. Session Engagement</p>
            <div className="flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-cyan-400 shrink-0" />
              <p className="text-sm sm:text-base font-bold font-mono text-cyan-300">{formatDuration(metrics.avgDurationSec)}</p>
            </div>
            <p className="text-[10px] font-mono text-slate-500">{metrics.avgSteps} avg actions / session</p>
          </div>

          <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-3 space-y-1">
            <p className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">Highlight Play Conversion</p>
            <div className="flex items-center gap-1.5">
              <PlayCircle className="w-4 h-4 text-emerald-400 shrink-0" />
              <p className="text-sm sm:text-base font-bold font-mono text-emerald-300">{metrics.playConversionPct}%</p>
            </div>
            <p className="text-[10px] font-mono text-slate-500">{metrics.matchClickPct}% match click rate</p>
          </div>

          <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-3 space-y-1">
            <p className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">Single-Step Bounce Rate</p>
            <div className="flex items-center gap-1.5">
              <TrendingDown className="w-4 h-4 text-amber-400 shrink-0" />
              <p className="text-sm sm:text-base font-bold font-mono text-amber-300">{metrics.bounceRatePct}%</p>
            </div>
            <p className="text-[10px] font-mono text-slate-500">{enrichedSessions.length.toLocaleString()} sessions loaded</p>
          </div>
        </div>

        {/* Top Countries & Android Versions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {metrics.topCountries.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-mono text-slate-400 inline-flex items-center gap-1">
                <MapPin className="w-3 h-3 text-emerald-400" /> Top Markets:
              </span>
              {metrics.topCountries.map(({ country, count }) => (
                <span key={country} className="px-2 py-0.5 bg-emerald-950/40 text-emerald-300 border border-emerald-800/50 rounded text-[11px] font-mono">
                  {country} ({count})
                </span>
              ))}
            </div>
          )}

          {stats.topVersions.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-mono text-slate-400">Versions:</span>
              {stats.topVersions.slice(0, 4).map(({ version, count }) => (
                <span key={version} className="px-2 py-0.5 bg-cyan-950/40 text-cyan-300 border border-cyan-800/60 rounded text-[11px] font-mono">
                  v{version} ({count})
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Primary Centerpiece: Revamped Session Journey Explorer */}
      {isLoading && enrichedSessions.length === 0 ? (
        <div className="h-64 rounded-2xl bg-slate-900/60 border border-slate-800 animate-pulse" />
      ) : (
        <SessionJourneyExplorer
          sessions={enrichedSessions}
          includeHeartbeats={includeHeartbeats}
          onToggleHeartbeats={() => setIncludeHeartbeats((prev) => !prev)}
        />
      )}

      {/* Unified Monetization (RevenueCat + AdMob) & Crashlytics Mirror */}
      <CrashesAndRevenuePanel events={filteredEvents} />

      {/* Behavioral Conversion Funnel & Geographic Device Table */}
      <AnalyticsFunnel events={filteredEvents} appSessions={filteredSessions} />
      <DeviceLocationTable appSessions={filteredSessions} events={filteredEvents} myDeviceId={myDeviceId} />
    </div>
  );
}
