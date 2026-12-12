'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import type { TelemetryTab } from './types';
import { TelemetryAuthGate } from './components/TelemetryAuthGate';
import { useTelemetryDashboard } from './hooks/useTelemetryDashboard';
import { CoverageMetricsDeck } from './components/CoverageMetricsDeck';
import { TelemetryHeader } from './components/TelemetryHeader';
import { QuotaGaugeCard } from './components/QuotaGaugeCard';
import { WaterfallCard } from './components/WaterfallCard';
import { GroupedWaterfallsView } from './components/GroupedWaterfallsView';
const PipelineFlowGraph = dynamic(() => import('./components/PipelineFlowGraph'), { ssr: false });
import { TelemetryNavigationRail } from './components/TelemetryNavigationRail';
import { LiveScoresPipelineView } from './components/LiveScoresPipelineView';
import { WebSubPipelineView } from './components/WebSubPipelineView';
import { NotificationsPipelineView } from './components/NotificationsPipelineView';
import { AnalyticsPipelineView } from './components/AnalyticsPipelineView';
import { ApiKeysPipelineView } from './components/ApiKeysPipelineView';
import { ShortsPipelineView } from './components/ShortsPipelineView';
import { TelemetryFilterBar } from './components/TelemetryFilterBar';
import { TaxonomyManagementModal } from './components/TaxonomyManagementModal';
import TelemetrySkeleton, {
  WaterfallGroupedSkeleton,
  WaterfallCardSkeleton,
} from './components/TelemetrySkeleton';

export default function TelemetryPage() {
  const [activeTab, setActiveTab] = useState<TelemetryTab>('highlights');
  const [isTaxonomyOpen, setIsTaxonomyOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'grouped' | 'flat'>('grouped');
  const state = useTelemetryDashboard();

  if (state.isLoading && state.authStatus === 'checking') {
    return <TelemetrySkeleton />;
  }

  if (state.authStatus === 'unauthorized') {
    return (
      <TelemetryAuthGate
        authError={state.authError}
        isRefreshing={state.isRefreshing}
        onAuthenticated={state.fetchTelemetry}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl 2xl:max-w-[1440px] mx-auto space-y-6">
        <TelemetryHeader
          onRefresh={state.fetchTelemetry}
          isRefreshing={state.isRefreshing}
          autoRefreshInterval={state.autoRefreshInterval}
          setAutoRefreshInterval={state.setAutoRefreshInterval}
          lastUpdated={state.data?.updated_at ? new Date(state.data.updated_at).toLocaleTimeString() : undefined}
          onExportJson={() =>
            navigator.clipboard.writeText(
              JSON.stringify(
                { telemetry: state.data, notifications: state.notifications, audience: state.audience },
                null,
                2,
              ),
            )
          }
          onClearLogs={state.handleClearLogs}
          isClearingLogs={state.isClearingLogs}
          onOpenTaxonomy={() => setIsTaxonomyOpen(true)}
        />

        {state.rateLimitNotice && (
          <div className="px-3.5 py-2.5 rounded-xl bg-amber-950/40 border border-amber-700/50 text-amber-200 text-xs font-mono">
            {state.rateLimitNotice}
          </div>
        )}

        {state.data?.quota && <QuotaGaugeCard quota={state.data.quota} />}

        <div className="flex flex-col lg:flex-row items-start gap-6">
          <TelemetryNavigationRail
            activeTab={activeTab}
            onTabChange={setActiveTab}
            unlinkedCount={state.unlinkedCount}
            liveMatchesCount={state.liveMatchesCount}
            notificationsCount={state.notifications?.notifications?.length ?? 0}
            analyticsCount={
              (state.totalSessionsCount || state.appSessions.length) +
              (state.totalAnalyticsCount || state.analyticsEvents.length)
            }
            websubStatus={state.data?.pipelines?.websub?.status}
            isLiveActive={state.liveMatchesCount > 0}
          />

          <div className="flex-1 min-w-0 w-full space-y-5">
            {activeTab === 'highlights' && (
              <>
                <CoverageMetricsDeck
                  metrics={state.coverageMetrics}
                  activeFilter={state.statusFilter}
                  onSelectFilter={state.setStatusFilter}
                  seasonFilter={state.seasonFilter}
                  onSeasonChange={state.handleSeasonChange}
                  isLoadingSeason={state.isSeasonLoading}
                />

                <PipelineFlowGraph
                  todayQuotaUsage={state.data?.quota?.hits_today ?? 0}
                  onNodeClick={(key) => state.setSearchQuery((prev) => (prev === key ? '' : key))}
                />

                <TelemetryFilterBar
                  searchQuery={state.searchQuery}
                  onSearchChange={state.setSearchQuery}
                  viewMode={viewMode}
                  onViewModeChange={setViewMode}
                  statusFilter={state.statusFilter}
                  onStatusFilterChange={state.setStatusFilter}
                />

                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-400 px-1 font-mono">
                    <span>
                      Diagnosed Match Waterfall Traces ({state.filteredWaterfalls.length} of {state.waterfalls.length})
                    </span>
                    <span>Click any match card to inspect diagnostic steps</span>
                  </div>

                  {state.isLoading || state.isSeasonLoading ? (
                    viewMode === 'grouped' ? (
                      <WaterfallGroupedSkeleton />
                    ) : (
                      <div className="space-y-2.5 animate-pulse">
                        {[1, 2, 3].map((i) => (
                          <WaterfallCardSkeleton key={i} />
                        ))}
                      </div>
                    )
                  ) : viewMode === 'grouped' ? (
                    <GroupedWaterfallsView
                      groups={state.groupedWaterfalls}
                      channelLookup={state.channelLookup}
                      onOverrideSuccess={state.fetchTelemetry}
                    />
                  ) : state.filteredWaterfalls.length === 0 ? (
                    <div className="p-12 text-center text-slate-500 font-mono text-sm bg-slate-900/40 rounded-xl border border-slate-800">
                      No matching waterfalls found for current search/filter.
                    </div>
                  ) : (
                    state.filteredWaterfalls.map((wf) => (
                      <WaterfallCard
                        key={wf.matchId}
                        waterfall={wf}
                        channelLookup={state.channelLookup}
                        onOverrideSuccess={state.fetchTelemetry}
                      />
                    ))
                  )}
                </div>
              </>
            )}

            {activeTab === 'fixtures' && (
              <LiveScoresPipelineView
                pipelineInfo={state.data?.pipelines?.fixtures}
                events={state.data?.events || []}
              />
            )}
            {activeTab === 'shorts' && (
              <ShortsPipelineView dbShorts={state.dbShorts} events={state.data?.events || []} />
            )}
            {activeTab === 'websub' && (
              <WebSubPipelineView
                pipelineInfo={state.data?.pipelines?.websub}
                events={state.data?.events || []}
              />
            )}
            {activeTab === 'notifications' && (
              <NotificationsPipelineView
                notificationsPayload={state.notifications}
                deliveryDays={state.fcmDelivery}
                audiencePayload={state.audience}
                clubNamesById={state.channelLookup.clubNamesById}
                analyticsEvents={state.analyticsEvents}
                appSessions={state.appSessions}
                profiles={state.profiles}
              />
            )}
            {activeTab === 'analytics' && (
              <AnalyticsPipelineView
                events={state.analyticsEvents}
                appSessions={state.appSessions}
                totalAnalyticsCount={state.totalAnalyticsCount}
                totalSessionsCount={state.totalSessionsCount}
                isLoading={state.isLoading}
              />
            )}
            {activeTab === 'apikeys' && <ApiKeysPipelineView />}
          </div>
        </div>

        <TaxonomyManagementModal isOpen={isTaxonomyOpen} onClose={() => setIsTaxonomyOpen(false)} />
      </div>
    </div>
  );
}
