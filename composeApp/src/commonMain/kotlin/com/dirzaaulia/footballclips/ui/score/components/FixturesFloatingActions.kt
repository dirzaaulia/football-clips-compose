package com.dirzaaulia.footballclips.ui.score.components

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier

@Composable
fun FixturesFloatingActions(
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
        modifier = modifier,
    )
}
