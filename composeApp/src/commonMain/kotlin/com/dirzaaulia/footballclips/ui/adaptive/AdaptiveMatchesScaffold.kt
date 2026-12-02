package com.dirzaaulia.footballclips.ui.adaptive

import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavDestination as AndroidNavDestination
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.dirzaaulia.footballclips.ui.home.HomeViewModel
import com.dirzaaulia.footballclips.ui.home.selectVideoById
import com.dirzaaulia.footballclips.ui.navigation.NavDestination
import com.dirzaaulia.footballclips.ui.navigation.bottomNavItems
import com.dirzaaulia.footballclips.ui.score.FixturesViewModel
import com.dirzaaulia.footballclips.ui.shorts.ShortsViewModel
import org.koin.compose.viewmodel.koinViewModel

@Immutable
internal data class AdaptiveScaffoldDeps(
    val navController: NavHostController,
    val currentDestination: AndroidNavDestination?,
    val navItems: List<NavDestination>,
    val videoState: MobileVideoPlayerState,
    val homeViewModel: HomeViewModel,
    val fixturesViewModel: FixturesViewModel,
    val shortsViewModel: ShortsViewModel,
    val navigateToTab: (String) -> Unit,
)

@Composable
fun AdaptiveMatchesScaffold(
    initialMatchId: String? = null,
    onMatchConsumed: (() -> Unit)? = null,
) {
    val navController = rememberNavController()
    val navBackStackEntry by navController.currentBackStackEntryAsState()
    val currentDestination = navBackStackEntry?.destination
    val videoState = remember { MobileVideoPlayerState() }
    val fixturesViewModel: FixturesViewModel = koinViewModel()
    val homeViewModel: HomeViewModel = koinViewModel()
    val shortsViewModel: ShortsViewModel = koinViewModel()
    val isMerchandiseEnabled by homeViewModel.isMerchandiseEnabled.collectAsStateWithLifecycle()
    val navItems = remember(isMerchandiseEnabled) {
        if (isMerchandiseEnabled) bottomNavItems else bottomNavItems.filter { it != NavDestination.Store }
    }
    val deps = AdaptiveScaffoldDeps(
        navController = navController,
        currentDestination = currentDestination,
        navItems = navItems,
        videoState = videoState,
        homeViewModel = homeViewModel,
        fixturesViewModel = fixturesViewModel,
        shortsViewModel = shortsViewModel,
        navigateToTab = rememberAdaptiveTabNavigator(navController),
    )
    AdaptiveScaffoldEffects(deps = deps, initialMatchId = initialMatchId, isMerchandiseEnabled = isMerchandiseEnabled, onMatchConsumed = onMatchConsumed)
    AdaptiveScaffoldContent(deps = deps)
}

@Composable
private fun AdaptiveScaffoldEffects(
    deps: AdaptiveScaffoldDeps,
    initialMatchId: String?,
    isMerchandiseEnabled: Boolean,
    onMatchConsumed: (() -> Unit)?,
) {
    val vmSelectedItem by deps.homeViewModel.selectedItem.collectAsStateWithLifecycle()
    LaunchedEffect(vmSelectedItem) {
        val item = vmSelectedItem
        if (item != null && deps.videoState.selectedItem != item) {
            deps.videoState.onVideoClick(item) { _ -> }
        }
    }
    LaunchedEffect(initialMatchId) {
        if (!initialMatchId.isNullOrBlank()) {
            deps.homeViewModel.selectVideoById(initialMatchId)
            onMatchConsumed?.invoke()
        }
    }
    LaunchedEffect(isMerchandiseEnabled, deps.currentDestination?.route) {
        if (!isMerchandiseEnabled && deps.currentDestination?.route == NavDestination.Store.route) {
            deps.navController.navigate(NavDestination.Home.route) {
                popUpTo(deps.navController.graph.findStartDestination().id) { inclusive = false }
                launchSingleTop = true
            }
        }
    }
    LaunchedEffect(deps.currentDestination?.route) {
        deps.currentDestination?.route?.let { route -> deps.homeViewModel.appAnalytics.trackScreenView(screenName = route) }
    }
}
