'use client';

import React from 'react';
import { CoverageMetricsDeck } from './CoverageMetricsDeck';
import { TelemetryFilterBar } from './TelemetryFilterBar';
import { WeekPicker } from './WeekPicker';
import { useWeekSelection } from './useWeekSelection';
import type { useTelemetryDashboard } from '../hooks/useTelemetryDashboard';

type DashboardState = ReturnType<typeof useTelemetryDashboard>;
type ViewMode = 'grouped' | 'flat';

interface HighlightsTabProps {
  state: DashboardState;
  viewMode: ViewMode;
  onViewModeChange: (m: ViewMode) => void;
  renderList: (activeWeekKey: string) => React.ReactNode;
}

/** Highlights tab: coverage deck, one merged filter bar (search, view, week, status), then the trace list. */
export function HighlightsTab({ state, viewMode, onViewModeChange, renderList }: HighlightsTabProps) {
  const { activeKey, setSelectedWeekKey } = useWeekSelection(state.groupedWaterfalls);
  const weekSlot =
    viewMode === 'grouped' && state.groupedWaterfalls.length > 0 ? (
      <WeekPicker groups={state.groupedWaterfalls} activeKey={activeKey} onSelect={setSelectedWeekKey} />
    ) : null;
  return (
    <>
      <CoverageMetricsDeck
        metrics={state.coverageMetrics}
        activeFilter={state.statusFilter}
        onSelectFilter={state.setStatusFilter}
        seasonFilter={state.seasonFilter}
        onSeasonChange={state.handleSeasonChange}
        isLoadingSeason={state.isSeasonLoading}
      />
      <TelemetryFilterBar
        searchQuery={state.searchQuery}
        onSearchChange={state.setSearchQuery}
        viewMode={viewMode}
        onViewModeChange={onViewModeChange}
        statusFilter={state.statusFilter}
        onStatusFilterChange={state.setStatusFilter}
        weekSlot={weekSlot}
      />
      {renderList(activeKey)}
    </>
  );
}
