package com.dirzaaulia.footballclips.ui.adaptive

import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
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
    NavHost(
        navController = navController,
        startDestination = NavDestination.Home.route,
        modifier = modifier.fillMaxSize(),
        enterTransition = { fadeIn(animationSpec = tween(350)) + slideInVertically(animationSpec = tween(350)) { it / 16 } },
        exitTransition = { fadeOut(animationSpec = tween(200)) },
        popEnterTransition = { fadeIn(animationSpec = tween(350)) },
        popExitTransition = { fadeOut(animationSpec = tween(200)) },
    ) {
        addPrimaryNavRoutes(
            navController = navController,
            homeViewModel = homeViewModel,
            fixturesViewModel = fixturesViewModel,
            shortsViewModel = shortsViewModel,
            onNavigateToFixtures = onNavigateToFixtures,
            onVideoClick = onVideoClick,
        )
        addSecondaryNavRoutes(
            navController = navController,
            homeViewModel = homeViewModel,
            onVideoClick = onVideoClick,
        )
    }
}

private fun NavGraphBuilder.addPrimaryNavRoutes(
    navController: NavHostController,
    homeViewModel: HomeViewModel,
    fixturesViewModel: FixturesViewModel,
    shortsViewModel: ShortsViewModel,
    onNavigateToFixtures: () -> Unit,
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
        )
    }
}

private fun NavGraphBuilder.addSecondaryNavRoutes(
    navController: NavHostController,
    homeViewModel: HomeViewModel,
    onVideoClick: (HighlightUiItem, (Boolean) -> Unit) -> Unit,
) {
    composable(NavDestination.Standings.route) {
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
            onSeasonSelected = { season -> standingsViewModel.setSeason(season) },
            onMatchClick = { match -> onVideoClick(HighlightUiItem.OracleMatch(match)) {} },
            onNavigateToSettings = { navController.navigate(NavDestination.Info.route) },
            onRetry = { standingsViewModel.getStandings() },
        )
        if (showMyClubsSheet) {
            MyClubsBottomSheet(
                selectedClubIds = favoriteClubs,
                onToggleClub = { clubId -> standingsViewModel.toggleFavoriteClub(clubId) },
                onDismissRequest = { standingsViewModel.setMyClubsSheetVisible(false) },
                clubs = supportedClubs,
                competitions = dynamicCompetitions,
                isPremium = isAdsRemoved,
            )
        }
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
