package com.dirzaaulia.footballclips.ui.adaptive

import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavGraphBuilder
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import com.dirzaaulia.footballclips.data.model.HighlightUiItem
import com.dirzaaulia.footballclips.ui.components.common.MyClubsBottomSheet
import com.dirzaaulia.footballclips.ui.home.HomeScreen
import com.dirzaaulia.footballclips.ui.home.HomeViewModel
import com.dirzaaulia.footballclips.ui.info.InfoScreen
import com.dirzaaulia.footballclips.ui.navigation.NavDestination
import com.dirzaaulia.footballclips.ui.score.MatchesAndHighlightsScreen
import com.dirzaaulia.footballclips.ui.score.FixturesViewModel
import com.dirzaaulia.footballclips.ui.score.StandingsScreen
import com.dirzaaulia.footballclips.ui.score.StandingsViewModel
import com.dirzaaulia.footballclips.ui.score.getStandings
import com.dirzaaulia.footballclips.ui.shorts.ShortsRoute
import com.dirzaaulia.footballclips.ui.shorts.ShortsViewModel
import com.dirzaaulia.footballclips.ui.store.ClubStoreScreen
import org.koin.compose.viewmodel.koinViewModel

@Composable
internal fun AdaptiveNavGraph(
    navController: NavHostController,
    homeViewModel: HomeViewModel,
    fixturesViewModel: FixturesViewModel,
    shortsViewModel: ShortsViewModel,
    onNavigateToFixtures: () -> Unit,
    onVideoClick: (HighlightUiItem, (Boolean) -> Unit) -> Unit,
    modifier: Modifier = Modifier,
) {
    var showSharedHubSheet by remember { mutableStateOf(false) }
    var showSharedPaywall by remember { mutableStateOf(false) }
    AdaptiveNavHost(
        navController = navController,
        homeViewModel = homeViewModel,
        fixturesViewModel = fixturesViewModel,
        shortsViewModel = shortsViewModel,
        onNavigateToFixtures = onNavigateToFixtures,
        onOpenHub = { showSharedHubSheet = true },
        onShowPaywall = { showSharedPaywall = true },
        onVideoClick = onVideoClick,
        modifier = modifier,
    )
    AdaptiveSharedHubSheets(
        navController = navController,
        homeViewModel = homeViewModel,
        showHubSheet = showSharedHubSheet,
        showPaywall = showSharedPaywall,
        onDismissHub = { showSharedHubSheet = false },
        onOpenMyClubs = { fixturesViewModel.setMyClubsSheetVisible(true) },
        onOpenPaywallFromHub = {
            homeViewModel.appAnalytics.trackPaywallView("quick_hub")
            showSharedHubSheet = false
            showSharedPaywall = true
        },
        onDismissPaywall = { showSharedPaywall = false },
    )
}

@Composable
private fun AdaptiveNavHost(
    navController: NavHostController,
    homeViewModel: HomeViewModel,
    fixturesViewModel: FixturesViewModel,
    shortsViewModel: ShortsViewModel,
    onNavigateToFixtures: () -> Unit,
    onOpenHub: () -> Unit,
    onShowPaywall: () -> Unit,
    onVideoClick: (HighlightUiItem, (Boolean) -> Unit) -> Unit,
    modifier: Modifier = Modifier,
) {
    NavHost(
        navController = navController,
        startDestination = NavDestination.Home.route,
        modifier = modifier.fillMaxSize(),
        enterTransition = { fadeIn(tween(350)) + slideInVertically(tween(350)) { it / 16 } },
        exitTransition = { fadeOut(tween(200)) },
        popEnterTransition = { fadeIn(tween(350)) },
        popExitTransition = { fadeOut(tween(200)) },
    ) {
        addPrimaryNavRoutes(
            navController, homeViewModel, fixturesViewModel, shortsViewModel,
            onNavigateToFixtures, onOpenHub, onShowPaywall, onVideoClick,
        )
        addSecondaryNavRoutes(navController, homeViewModel, onOpenHub, onShowPaywall, onVideoClick)
    }
}

private fun NavGraphBuilder.addPrimaryNavRoutes(
    navController: NavHostController,
    homeViewModel: HomeViewModel,
    fixturesViewModel: FixturesViewModel,
    shortsViewModel: ShortsViewModel,
    onNavigateToFixtures: () -> Unit,
    onOpenHub: () -> Unit,
    onShowPaywall: () -> Unit,
    onVideoClick: (HighlightUiItem, (Boolean) -> Unit) -> Unit,
) {
    composable(NavDestination.Home.route) {
        HomeScreen(
            viewModel = homeViewModel,
            onNavigateToFixtures = onNavigateToFixtures,
            onNavigateToStore = { navController.navigate(NavDestination.Store.route) },
            onNavigateToSettings = { navController.navigate(NavDestination.Info.route) },
            onVideoClick = onVideoClick,
        )
    }
    composable(NavDestination.Shorts.route) {
        ShortsRoute(viewModel = shortsViewModel)
    }
    composable(NavDestination.Fixtures.route) {
        MatchesAndHighlightsScreen(
            viewModel = fixturesViewModel,
            onVideoClick = onVideoClick,
            onNavigateToSettings = { navController.navigate(NavDestination.Info.route) },
            onOpenHub = onOpenHub,
            onShowPaywall = onShowPaywall,
        )
    }
}

private fun NavGraphBuilder.addSecondaryNavRoutes(
    navController: NavHostController,
    homeViewModel: HomeViewModel,
    onOpenHub: () -> Unit,
    onShowPaywall: () -> Unit,
    onVideoClick: (HighlightUiItem, (Boolean) -> Unit) -> Unit,
) {
    composable(NavDestination.Standings.route) {
        StandingsRouteContent(navController, onOpenHub, onShowPaywall, onVideoClick)
    }
    composable(NavDestination.Store.route) {
        ClubStoreScreen(onBack = { navController.popBackStack() })
    }
    composable(NavDestination.Info.route) {
        InfoScreen(
            sharedHomeViewModel = homeViewModel,
            onBack = { navController.popBackStack() },
        )
    }
}

@Composable
private fun StandingsRouteContent(
    navController: NavHostController,
    onOpenHub: () -> Unit,
    onShowPaywall: () -> Unit,
    onVideoClick: (HighlightUiItem, (Boolean) -> Unit) -> Unit,
) {
    val standingsViewModel: StandingsViewModel = koinViewModel()
    val standingsState by standingsViewModel.standingsState.collectAsStateWithLifecycle()
    val dynamicCompetitions by standingsViewModel.competitions.collectAsStateWithLifecycle()
    val selectedCompetitionId by standingsViewModel.selectedCompetitionId.collectAsStateWithLifecycle()
    val selectedSeason by standingsViewModel.selectedSeason.collectAsStateWithLifecycle()
    val isAdsRemoved by standingsViewModel.isAdsRemoved.collectAsStateWithLifecycle()
    val favoriteClubs by standingsViewModel.favoriteClubs.collectAsStateWithLifecycle()
    val supportedClubs by standingsViewModel.supportedClubs.collectAsStateWithLifecycle()
    val showMyClubsSheet by standingsViewModel.showMyClubsSheet.collectAsStateWithLifecycle()
    StandingsScreen(
        state = standingsState,
        isAdsRemoved = isAdsRemoved,
        selectedCompetitionId = selectedCompetitionId,
        dynamicCompetitions = dynamicCompetitions,
        selectedSeason = selectedSeason,
        favoriteClubsCount = favoriteClubs.size,
        onShowMyClubs = { standingsViewModel.setMyClubsSheetVisible(true) },
        onLeagueSelected = { _, compId -> standingsViewModel.selectCompetition(compId ?: "PL") },
        onSeasonSelected = { standingsViewModel.setSeason(it) },
        onMatchClick = { onVideoClick(HighlightUiItem.OracleMatch(it)) {} },
        onNavigateToSettings = { navController.navigate(NavDestination.Info.route) },
        onOpenHub = onOpenHub,
        onShowPaywall = onShowPaywall,
        onRetry = { standingsViewModel.getStandings() },
    )
    if (showMyClubsSheet) {
        MyClubsBottomSheet(
            selectedClubIds = favoriteClubs,
            onToggleClub = { standingsViewModel.toggleFavoriteClub(it) },
            onDismissRequest = { standingsViewModel.setMyClubsSheetVisible(false) },
            clubs = supportedClubs, competitions = dynamicCompetitions, isPremium = isAdsRemoved,
        )
    }
}
