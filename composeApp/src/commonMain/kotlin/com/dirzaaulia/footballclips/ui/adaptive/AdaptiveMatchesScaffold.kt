package com.dirzaaulia.footballclips.ui.adaptive

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.widthIn
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.dirzaaulia.footballclips.ui.components.common.MyClubsBottomSheet
import com.dirzaaulia.footballclips.ui.home.HomeViewModel
import com.dirzaaulia.footballclips.ui.home.selectVideo
import com.dirzaaulia.footballclips.ui.home.selectVideoById
import com.dirzaaulia.footballclips.ui.home.setDarkMode
import com.dirzaaulia.footballclips.ui.home.setFavoriteClubs
import com.dirzaaulia.footballclips.ui.home.setSpoilerFreePreference
import com.dirzaaulia.footballclips.ui.home.toggleFavoriteClub
import com.dirzaaulia.footballclips.ui.navigation.NavDestination
import com.dirzaaulia.footballclips.ui.navigation.bottomNavItems
import com.dirzaaulia.footballclips.ui.onboarding.OnboardingScreen
import com.dirzaaulia.footballclips.ui.score.FixturesViewModel
import com.dirzaaulia.footballclips.ui.score.MatchStatusFilter
import com.dirzaaulia.footballclips.ui.shorts.ShortsViewModel
import org.koin.compose.viewmodel.koinViewModel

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

    val vmSelectedItem by homeViewModel.selectedItem.collectAsStateWithLifecycle()
    LaunchedEffect(vmSelectedItem) {
        val item = vmSelectedItem
        if (item != null && videoState.selectedItem != item) {
            videoState.onVideoClick(item) { _ -> }
        }
    }

    LaunchedEffect(initialMatchId) {
        if (!initialMatchId.isNullOrBlank()) {
            homeViewModel.selectVideoById(initialMatchId)
            onMatchConsumed?.invoke()
        }
    }

    val navigateToTab = rememberAdaptiveTabNavigator(navController)

    val isMerchandiseEnabled by homeViewModel.isMerchandiseEnabled.collectAsStateWithLifecycle()
    val navItems = remember(isMerchandiseEnabled) {
        if (isMerchandiseEnabled) bottomNavItems else bottomNavItems.filter { it != NavDestination.Store }
    }

    LaunchedEffect(isMerchandiseEnabled, currentDestination?.route) {
        if (!isMerchandiseEnabled && currentDestination?.route == NavDestination.Store.route) {
            navController.navigate(NavDestination.Home.route) {
                popUpTo(navController.graph.findStartDestination().id) { inclusive = false }
                launchSingleTop = true
            }
        }
    }

    LaunchedEffect(currentDestination?.route) {
        currentDestination?.route?.let { route ->
            homeViewModel.appAnalytics.trackScreenView(screenName = route)
        }
    }

    val isSpoilerFreeConfigured by homeViewModel.isSpoilerFreeConfigured.collectAsStateWithLifecycle()
    val supportedClubs by homeViewModel.supportedClubs.collectAsStateWithLifecycle()
    val isDarkMode by homeViewModel.isDarkMode.collectAsStateWithLifecycle()
    var pendingNotificationPrompt by rememberSaveable { mutableStateOf(false) }

    if (isSpoilerFreeConfigured == false) {
        OnboardingScreen(
            clubs = supportedClubs,
            initialDarkMode = isDarkMode,
            onComplete = { isSpoilerFree, isDark, selectedClubs ->
                homeViewModel.setSpoilerFreePreference(isSpoilerFree)
                homeViewModel.setDarkMode(isDark)
                homeViewModel.setFavoriteClubs(selectedClubs)
                pendingNotificationPrompt = true
            },
        )
        return
    }

    val bottomNavPadding = WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding()

    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val sizeProfile = computeWindowSizeProfile(width = maxWidth, height = maxHeight)
        val isLandscape = sizeProfile.isLandscape
        val shouldUseNavRail = sizeProfile.shouldUseNavigationRail
        val verticalPadding = if (isLandscape) 10.dp else 20.dp
        val contentMaxWidthModifier = if (sizeProfile.isExtraLarge) {
            Modifier.widthIn(max = 1520.dp).fillMaxSize()
        } else {
            Modifier.fillMaxSize()
        }

        val favoriteClubs by homeViewModel.favoriteClubs.collectAsStateWithLifecycle()
        val isSpoilerFreeMode by homeViewModel.isSpoilerFreeMode.collectAsStateWithLifecycle()
        val selectedSeason by homeViewModel.selectedSeason.collectAsStateWithLifecycle()
        val isPremium by homeViewModel.isPremium.collectAsStateWithLifecycle()
        var showMyClubsSheet by remember { mutableStateOf(false) }

        Row(modifier = Modifier.fillMaxSize()) {
            if (shouldUseNavRail) {
                WebNavigationRail(
                    currentDestination = currentDestination,
                    items = navItems,
                    favoriteClubsCount = favoriteClubs.size,
                    selectedSeason = selectedSeason,
                    isSpoilerFree = isSpoilerFreeMode,
                    isPremium = isPremium,
                    onShowMyClubs = { showMyClubsSheet = true },
                    onSwitchSeason = { homeViewModel.setSeason(it) },
                    onToggleSpoilerFree = { homeViewModel.setSpoilerFreePreference(!isSpoilerFreeMode) },
                    onGoPremium = { navController.navigate(NavDestination.Info.route) },
                    onNavigate = navigateToTab,
                )
            }

            Box(
                contentAlignment = Alignment.TopCenter,
                modifier = Modifier
                    .weight(1f)
                    .fillMaxHeight()
                    .then(
                        if (shouldUseNavRail) {
                            Modifier.consumeWindowInsets(WindowInsets.safeDrawing.only(WindowInsetsSides.Start))
                        } else {
                            Modifier
                        },
                    ),
            ) {
                AdaptiveNavGraph(
                    navController = navController,
                    homeViewModel = homeViewModel,
                    fixturesViewModel = fixturesViewModel,
                    shortsViewModel = shortsViewModel,
                    modifier = contentMaxWidthModifier,
                    onNavigateToFixtures = {
                        fixturesViewModel.selectStatusFilter(MatchStatusFilter.LIVE)
                        navigateToTab(NavDestination.Fixtures.route)
                    },
                    onVideoClick = { item, onDismiss ->
                        homeViewModel.selectVideo(item)
                        videoState.onVideoClick(item, onDismiss)
                    },
                )

                if (!shouldUseNavRail) {
                    val hasLiveMatch by fixturesViewModel.hasLiveMatch.collectAsStateWithLifecycle()
                    val isHomeScrolled by homeViewModel.showScrollToTop.collectAsStateWithLifecycle()
                    val isFixturesScrolled by fixturesViewModel.showScrollToTop.collectAsStateWithLifecycle()

                    AdaptiveBottomFloatingDock(
                        currentDestination = currentDestination,
                        navItems = navItems,
                        hasLiveMatch = hasLiveMatch,
                        isHomeScrolled = isHomeScrolled,
                        isFixturesScrolled = isFixturesScrolled,
                        bottomNavPadding = bottomNavPadding,
                        verticalPadding = verticalPadding,
                        onTabSwitch = { route ->
                            homeViewModel.appAnalytics.trackTabSwitch(tabName = route)
                            navigateToTab(route)
                        },
                        onHomeScrollToTop = { homeViewModel.triggerScrollToTop() },
                        onFixturesScrollToTop = { fixturesViewModel.triggerScrollToTop() },
                    )
                }
            }
        }

        val isScoreMyClubsSheetVisible by fixturesViewModel.showMyClubsSheet.collectAsStateWithLifecycle()
        val competitions by homeViewModel.competitions.collectAsStateWithLifecycle()
        if (showMyClubsSheet || isScoreMyClubsSheetVisible) {
            MyClubsBottomSheet(
                selectedClubIds = favoriteClubs,
                onToggleClub = { homeViewModel.toggleFavoriteClub(it) },
                onDismissRequest = {
                    showMyClubsSheet = false
                    fixturesViewModel.setMyClubsSheetVisible(false)
                },
                clubs = supportedClubs,
                competitions = competitions,
            )
        }

        OnboardingNotificationPrompt(
            visible = pendingNotificationPrompt,
            onDismiss = { pendingNotificationPrompt = false },
        )

        AdaptiveVideoOverlay(
            videoState = videoState,
            homeViewModel = homeViewModel,
            fixturesViewModel = fixturesViewModel,
            isLandscape = isLandscape,
            bottomPadding = bottomNavPadding,
        )
    }
}
