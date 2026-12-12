package com.dirzaaulia.footballclips.ui.adaptive

import androidx.compose.foundation.layout.BoxScope
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.dirzaaulia.footballclips.ui.score.MatchStatusFilter

@Composable
internal fun BoxScope.AdaptiveBottomDockHost(
    deps: AdaptiveScaffoldDeps,
    isLandscape: Boolean,
    bottomNavPadding: Dp,
) {
    val hasLiveMatch by deps.fixturesViewModel.hasLiveMatch.collectAsStateWithLifecycle()
    val isHomeScrolled by deps.homeViewModel.showScrollToTop.collectAsStateWithLifecycle()
    val isHomeFilterSheetOpen by deps.homeViewModel.showFilterSheet.collectAsStateWithLifecycle()
    val hasActiveHomeFilters = collectHasActiveHomeFilters(deps)
    val isFixturesScrolled by deps.fixturesViewModel.showScrollToTop.collectAsStateWithLifecycle()
    val isFilterSheetOpen by deps.fixturesViewModel.showFilterSheet.collectAsStateWithLifecycle()
    val hasActiveFilters = collectHasActiveFixturesFilters(deps)
    AdaptiveBottomFloatingDock(
        currentDestination = deps.currentDestination,
        navItems = deps.navItems,
        hasLiveMatch = hasLiveMatch,
        isHomeScrolled = isHomeScrolled,
        isFixturesScrolled = isFixturesScrolled,
        hasActiveHomeFilters = hasActiveHomeFilters,
        isHomeFilterSheetOpen = isHomeFilterSheetOpen,
        hasActiveFixturesFilters = hasActiveFilters,
        isFixturesFilterSheetOpen = isFilterSheetOpen,
        bottomNavPadding = bottomNavPadding,
        verticalPadding = if (isLandscape) 10.dp else 20.dp,
        onTabSwitch = { route ->
            deps.homeViewModel.appAnalytics.trackTabSwitch(tabName = route)
            deps.navigateToTab(route)
        },
        onHomeScrollToTop = { deps.homeViewModel.triggerScrollToTop() },
        onToggleHomeFilterSheet = { deps.homeViewModel.setFilterSheetVisible(!isHomeFilterSheetOpen) },
        onFixturesScrollToTop = { deps.fixturesViewModel.triggerScrollToTop() },
        onToggleFixturesFilterSheet = { deps.fixturesViewModel.toggleFilterSheet() },
    )
}

@Composable
private fun collectHasActiveHomeFilters(deps: AdaptiveScaffoldDeps): Boolean {
    val homeFilterState by deps.homeViewModel.filterState.collectAsStateWithLifecycle()
    val homeSelectedComp by deps.homeViewModel.selectedCompetitionId.collectAsStateWithLifecycle()
    val homeSelectedLeagueId by deps.homeViewModel.selectedLeagueId.collectAsStateWithLifecycle()
    return homeFilterState.selectedLeagues.isNotEmpty() ||
        homeFilterState.searchQuery.isNotBlank() ||
        homeSelectedComp != null ||
        homeSelectedLeagueId != null
}

@Composable
private fun collectHasActiveFixturesFilters(deps: AdaptiveScaffoldDeps): Boolean {
    val selectedDate by deps.fixturesViewModel.selectedDate.collectAsStateWithLifecycle()
    val selectedComp by deps.fixturesViewModel.selectedCompetitionId.collectAsStateWithLifecycle()
    val statusFilter by deps.fixturesViewModel.selectedStatusFilter.collectAsStateWithLifecycle()
    val isMyClubsActive by deps.fixturesViewModel.isMyClubsFilterActive.collectAsStateWithLifecycle()
    return selectedDate != null || selectedComp != null || statusFilter != MatchStatusFilter.ALL || isMyClubsActive
}
