package com.dirzaaulia.footballclips.ui.adaptive

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateContentSize
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandHorizontally
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.shrinkHorizontally
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.navigation.NavDestination as AndroidNavDestination
import com.dirzaaulia.footballclips.ui.components.common.FloatingPillNavigationBar
import com.dirzaaulia.footballclips.ui.home.HomeScreenFloatingActions
import com.dirzaaulia.footballclips.ui.navigation.NavDestination
import com.dirzaaulia.footballclips.ui.score.components.FixturesFloatingActions

@Composable
internal fun BoxScope.AdaptiveBottomFloatingDock(
    currentDestination: AndroidNavDestination?,
    navItems: List<NavDestination>,
    hasLiveMatch: Boolean,
    isHomeScrolled: Boolean,
    isFixturesScrolled: Boolean,
    hasActiveHomeFilters: Boolean,
    isHomeFilterSheetOpen: Boolean,
    hasActiveFixturesFilters: Boolean,
    isFixturesFilterSheetOpen: Boolean,
    bottomNavPadding: Dp,
    verticalPadding: Dp,
    onTabSwitch: (String) -> Unit,
    onHomeScrollToTop: () -> Unit,
    onToggleHomeFilterSheet: () -> Unit,
    onFixturesScrollToTop: () -> Unit,
    onToggleFixturesFilterSheet: () -> Unit,
) {
    val isHomeRoute = currentDestination?.route == NavDestination.Home.route
    val isFixturesRoute = currentDestination?.route == NavDestination.Fixtures.route
    Row(
        modifier = Modifier
            .align(Alignment.BottomCenter)
            .padding(bottom = bottomNavPadding)
            .padding(horizontal = 12.dp, vertical = verticalPadding)
            .animateContentSize(),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        FloatingPillNavigationBar(currentDestination = currentDestination, onNavigate = onTabSwitch, hasLiveMatch = hasLiveMatch, items = navItems)
        FloatingDockActions(
            isHomeRoute = isHomeRoute,
            isFixturesRoute = isFixturesRoute,
            isHomeScrolled = isHomeScrolled,
            isFixturesScrolled = isFixturesScrolled,
            hasActiveHomeFilters = hasActiveHomeFilters,
            isHomeFilterSheetOpen = isHomeFilterSheetOpen,
            hasActiveFixturesFilters = hasActiveFixturesFilters,
            isFixturesFilterSheetOpen = isFixturesFilterSheetOpen,
            onHomeScrollToTop = onHomeScrollToTop,
            onToggleHomeFilterSheet = onToggleHomeFilterSheet,
            onFixturesScrollToTop = onFixturesScrollToTop,
            onToggleFixturesFilterSheet = onToggleFixturesFilterSheet,
        )
    }
}

@Composable
private fun FloatingDockActions(
    isHomeRoute: Boolean,
    isFixturesRoute: Boolean,
    isHomeScrolled: Boolean,
    isFixturesScrolled: Boolean,
    hasActiveHomeFilters: Boolean,
    isHomeFilterSheetOpen: Boolean,
    hasActiveFixturesFilters: Boolean,
    isFixturesFilterSheetOpen: Boolean,
    onHomeScrollToTop: () -> Unit,
    onToggleHomeFilterSheet: () -> Unit,
    onFixturesScrollToTop: () -> Unit,
    onToggleFixturesFilterSheet: () -> Unit,
) {
    AnimatedVisibility(
        visible = isHomeRoute || isFixturesRoute,
        enter = fadeIn(tween(350)) + expandHorizontally(tween(350)) + scaleIn(tween(350)),
        exit = fadeOut(tween(250)) + shrinkHorizontally(tween(250)) + scaleOut(tween(250)),
    ) {
        Row(modifier = Modifier.padding(start = 8.dp)) {
            if (isHomeRoute) {
                HomeScreenFloatingActions(
                    isScrolled = isHomeScrolled,
                    hasActiveFilters = hasActiveHomeFilters,
                    isFilterSheetOpen = isHomeFilterSheetOpen,
                    onScrollToTop = onHomeScrollToTop,
                    onToggleFilterSheet = onToggleHomeFilterSheet,
                )
            } else if (isFixturesRoute) {
                FixturesFloatingActions(
                    isScrolled = isFixturesScrolled,
                    hasActiveFilters = hasActiveFixturesFilters,
                    isFilterSheetOpen = isFixturesFilterSheetOpen,
                    onScrollToTop = onFixturesScrollToTop,
                    onToggleFilterSheet = onToggleFixturesFilterSheet,
                )
            }
        }
    }
}
