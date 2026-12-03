package com.dirzaaulia.footballclips.ui.adaptive

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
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
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.dirzaaulia.footballclips.ui.components.common.MyClubsBottomSheet
import com.dirzaaulia.footballclips.ui.home.selectVideo
import com.dirzaaulia.footballclips.ui.home.setDarkMode
import com.dirzaaulia.footballclips.ui.home.setFavoriteClubs
import com.dirzaaulia.footballclips.ui.home.setSpoilerFreePreference
import com.dirzaaulia.footballclips.ui.home.toggleFavoriteClub
import com.dirzaaulia.footballclips.ui.navigation.NavDestination
import com.dirzaaulia.footballclips.ui.onboarding.OnboardingScreen
import com.dirzaaulia.footballclips.ui.score.MatchStatusFilter

@Composable
internal fun AdaptiveScaffoldContent(deps: AdaptiveScaffoldDeps) {
    val isSpoilerFreeConfigured by deps.homeViewModel.isSpoilerFreeConfigured.collectAsStateWithLifecycle()
    val supportedClubs by deps.homeViewModel.supportedClubs.collectAsStateWithLifecycle()
    val isDarkMode by deps.homeViewModel.isDarkMode.collectAsStateWithLifecycle()
    var pendingNotificationPrompt by rememberSaveable { mutableStateOf(false) }

    if (isSpoilerFreeConfigured == false) {
        OnboardingScreen(
            clubs = supportedClubs,
            initialDarkMode = isDarkMode,
            onComplete = { isSpoilerFree, isDark, selectedClubs ->
                deps.homeViewModel.setSpoilerFreePreference(isSpoilerFree)
                deps.homeViewModel.setDarkMode(isDark)
                deps.homeViewModel.setFavoriteClubs(selectedClubs)
                pendingNotificationPrompt = true
            },
        )
        return
    }
    AdaptiveScaffoldViewport(
        deps = deps,
        pendingNotificationPrompt = pendingNotificationPrompt,
        onDismissNotificationPrompt = { pendingNotificationPrompt = false },
    )
}

@Composable
private fun AdaptiveScaffoldViewport(
    deps: AdaptiveScaffoldDeps,
    pendingNotificationPrompt: Boolean,
    onDismissNotificationPrompt: () -> Unit,
) {
    val bottomNavPadding = WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding()
    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val sizeProfile = computeWindowSizeProfile(width = maxWidth, height = maxHeight)
        var showMyClubsSheet by remember { mutableStateOf(false) }
        AdaptiveScaffoldWorkspaceRow(
            deps = deps,
            sizeProfile = sizeProfile,
            bottomNavPadding = bottomNavPadding,
            onShowMyClubs = { showMyClubsSheet = true },
        )
        AdaptiveScaffoldOverlays(
            deps = deps,
            showMyClubsSheet = showMyClubsSheet,
            onDismissMyClubs = { showMyClubsSheet = false },
            pendingNotificationPrompt = pendingNotificationPrompt,
            onDismissNotificationPrompt = onDismissNotificationPrompt,
            isLandscape = sizeProfile.isLandscape,
            bottomNavPadding = bottomNavPadding,
        )
    }
}

@Composable
private fun AdaptiveScaffoldWorkspaceRow(
    deps: AdaptiveScaffoldDeps,
    sizeProfile: WindowSizeProfile,
    bottomNavPadding: Dp,
    onShowMyClubs: () -> Unit,
) {
    val favoriteClubs by deps.homeViewModel.favoriteClubs.collectAsStateWithLifecycle()
    val isSpoilerFreeMode by deps.homeViewModel.isSpoilerFreeMode.collectAsStateWithLifecycle()
    val selectedSeason by deps.homeViewModel.selectedSeason.collectAsStateWithLifecycle()
    val isPremium by deps.homeViewModel.isPremium.collectAsStateWithLifecycle()
    Row(modifier = Modifier.fillMaxSize()) {
        if (sizeProfile.shouldUseNavigationRail) {
            WebNavigationRail(
                currentDestination = deps.currentDestination,
                items = deps.navItems,
                favoriteClubsCount = favoriteClubs.size,
                selectedSeason = selectedSeason,
                isSpoilerFree = isSpoilerFreeMode,
                isPremium = isPremium,
                onShowMyClubs = onShowMyClubs,
                onSwitchSeason = { deps.homeViewModel.setSeason(it) },
                onToggleSpoilerFree = { deps.homeViewModel.setSpoilerFreePreference(!isSpoilerFreeMode) },
                onGoPremium = { deps.navController.navigate(NavDestination.Info.route) },
                onNavigate = deps.navigateToTab,
            )
        }
        AdaptiveScaffoldMainPane(
            modifier = Modifier.weight(1f).fillMaxHeight(),
            deps = deps,
            sizeProfile = sizeProfile,
            bottomNavPadding = bottomNavPadding,
        )
    }
}

@Composable
private fun AdaptiveScaffoldMainPane(
    modifier: Modifier,
    deps: AdaptiveScaffoldDeps,
    sizeProfile: WindowSizeProfile,
    bottomNavPadding: Dp,
) {
    val contentMaxWidthModifier = if (sizeProfile.isExtraLarge) {
        Modifier.widthIn(max = 1520.dp).fillMaxSize()
    } else {
        Modifier.fillMaxSize()
    }
    val paneModifier = if (sizeProfile.shouldUseNavigationRail) {
        modifier.consumeWindowInsets(WindowInsets.safeDrawing.only(WindowInsetsSides.Start))
    } else {
        modifier
    }
    Box(contentAlignment = Alignment.TopCenter, modifier = paneModifier) {
        AdaptiveNavGraph(
            navController = deps.navController,
            homeViewModel = deps.homeViewModel,
            fixturesViewModel = deps.fixturesViewModel,
            shortsViewModel = deps.shortsViewModel,
            modifier = contentMaxWidthModifier,
            onNavigateToFixtures = {
                deps.fixturesViewModel.selectStatusFilter(MatchStatusFilter.LIVE)
                deps.navigateToTab(NavDestination.Fixtures.route)
            },
            onVideoClick = { item, onDismiss ->
                deps.homeViewModel.selectVideo(item)
                deps.videoState.onVideoClick(item, onDismiss)
            },
        )
        if (!sizeProfile.shouldUseNavigationRail) {
            AdaptiveBottomDockHost(deps = deps, isLandscape = sizeProfile.isLandscape, bottomNavPadding = bottomNavPadding)
        }
    }
}

@Composable
private fun BoxScope.AdaptiveBottomDockHost(
    deps: AdaptiveScaffoldDeps,
    isLandscape: Boolean,
    bottomNavPadding: Dp,
) {
    val hasLiveMatch by deps.fixturesViewModel.hasLiveMatch.collectAsStateWithLifecycle()
    val isHomeScrolled by deps.homeViewModel.showScrollToTop.collectAsStateWithLifecycle()
    val isFixturesScrolled by deps.fixturesViewModel.showScrollToTop.collectAsStateWithLifecycle()
    AdaptiveBottomFloatingDock(
        currentDestination = deps.currentDestination,
        navItems = deps.navItems,
        hasLiveMatch = hasLiveMatch,
        isHomeScrolled = isHomeScrolled,
        isFixturesScrolled = isFixturesScrolled,
        bottomNavPadding = bottomNavPadding,
        verticalPadding = if (isLandscape) 10.dp else 20.dp,
        onTabSwitch = { route ->
            deps.homeViewModel.appAnalytics.trackTabSwitch(tabName = route)
            deps.navigateToTab(route)
        },
        onHomeScrollToTop = { deps.homeViewModel.triggerScrollToTop() },
        onFixturesScrollToTop = { deps.fixturesViewModel.triggerScrollToTop() },
    )
}

@Composable
private fun BoxScope.AdaptiveScaffoldOverlays(
    deps: AdaptiveScaffoldDeps,
    showMyClubsSheet: Boolean,
    onDismissMyClubs: () -> Unit,
    pendingNotificationPrompt: Boolean,
    onDismissNotificationPrompt: () -> Unit,
    isLandscape: Boolean,
    bottomNavPadding: Dp,
) {
    val favoriteClubs by deps.homeViewModel.favoriteClubs.collectAsStateWithLifecycle()
    val supportedClubs by deps.homeViewModel.supportedClubs.collectAsStateWithLifecycle()
    val isScoreMyClubsSheetVisible by deps.fixturesViewModel.showMyClubsSheet.collectAsStateWithLifecycle()
    val competitions by deps.homeViewModel.competitions.collectAsStateWithLifecycle()
    val isPremium by deps.homeViewModel.isPremium.collectAsStateWithLifecycle()
    if (showMyClubsSheet || isScoreMyClubsSheetVisible) {
        MyClubsBottomSheet(
            selectedClubIds = favoriteClubs,
            onToggleClub = { deps.homeViewModel.toggleFavoriteClub(it) },
            onDismissRequest = {
                onDismissMyClubs()
                deps.fixturesViewModel.setMyClubsSheetVisible(false)
            },
            clubs = supportedClubs,
            competitions = competitions,
            isPremium = isPremium,
        )
    }
    OnboardingNotificationPrompt(visible = pendingNotificationPrompt, onDismiss = onDismissNotificationPrompt)
    AdaptiveVideoOverlay(
        videoState = deps.videoState,
        homeViewModel = deps.homeViewModel,
        fixturesViewModel = deps.fixturesViewModel,
        isLandscape = isLandscape,
        bottomPadding = bottomNavPadding,
    )
}
