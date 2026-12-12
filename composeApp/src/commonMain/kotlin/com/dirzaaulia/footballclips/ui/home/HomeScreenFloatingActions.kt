package com.dirzaaulia.footballclips.ui.home

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import com.dirzaaulia.footballclips.ui.score.components.FixturesExpressiveFabMenu

@Composable
internal fun HomeScreenFloatingActions(
    isScrolled: Boolean,
    hasActiveFilters: Boolean,
    isFilterSheetOpen: Boolean,
    onScrollToTop: () -> Unit,
    onToggleFilterSheet: () -> Unit,
    modifier: Modifier = Modifier,
) {
    FixturesExpressiveFabMenu(
        isScrolled = isScrolled,
        hasActiveFilters = hasActiveFilters,
        isFilterSheetOpen = isFilterSheetOpen,
        onScrollToTop = onScrollToTop,
        onToggleFilterSheet = onToggleFilterSheet,
        actionsContentDescription = "Highlights Actions",
        modifier = modifier,
    )
}
