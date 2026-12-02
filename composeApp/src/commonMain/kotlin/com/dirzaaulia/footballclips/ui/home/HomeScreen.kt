package com.dirzaaulia.footballclips.ui.home

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.grid.LazyGridState
import androidx.compose.foundation.lazy.grid.rememberLazyGridState
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material3.Scaffold
import androidx.compose.material3.ScaffoldDefaults
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.dirzaaulia.footballclips.data.model.HighlightUiItem
import kotlinx.coroutines.launch
import org.koin.compose.viewmodel.koinViewModel
import kotlin.time.Clock

@Composable
fun HomeScreen(
    modifier: Modifier = Modifier,
    viewModel: HomeViewModel = koinViewModel(),
    listState: LazyListState = rememberLazyListState(),
    gridState: LazyGridState = rememberLazyGridState(),
    onNavigateToFixtures: () -> Unit = {},
    onNavigateToStore: () -> Unit = {},
    onNavigateToSettings: () -> Unit = {},
    onVideoClick: (HighlightUiItem, onDismiss: (Boolean) -> Unit) -> Unit,
) {
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    val offerings by viewModel.offerings.collectAsStateWithLifecycle()
    val isPremium by viewModel.isPremium.collectAsStateWithLifecycle()
    val isAdsRemoved by viewModel.isAdsRemoved.collectAsStateWithLifecycle()
    val isMerchandiseEnabled by viewModel.isMerchandiseEnabled.collectAsStateWithLifecycle()
    val profile by viewModel.currentUserProfile.collectAsStateWithLifecycle(initialValue = null)
    val customerInfo by viewModel.customerInfo.collectAsStateWithLifecycle(initialValue = null)
    val snackbarHostState = remember { SnackbarHostState() }
    val coroutineScope = rememberCoroutineScope()

    LaunchedEffect(Unit) {
        viewModel.appAnalytics.trackSessionStart()
    }

    val isDarkMode by viewModel.isDarkMode.collectAsStateWithLifecycle()
    val isSpoilerFreeMode by viewModel.isSpoilerFreeMode.collectAsStateWithLifecycle()
    val isSpoilerFreeConfigured by viewModel.isSpoilerFreeConfigured.collectAsStateWithLifecycle()
    val isDebugPremium by viewModel.isDebugPremium.collectAsStateWithLifecycle()
    val isForceNonPremium by viewModel.isForceNonPremium.collectAsStateWithLifecycle()
    val isBillingLoading by viewModel.isBillingLoading.collectAsStateWithLifecycle()

    var revealedItemIds by remember { mutableStateOf(emptySet<String>()) }
    var titleTapCount by remember { mutableStateOf(0) }
    var lastTitleTapTime by remember { mutableStateOf(0L) }
    var showDevScreen by remember { mutableStateOf(false) }

    var showPaywall by remember { mutableStateOf(false) }
    var showFilterSheet by remember { mutableStateOf(false) }
    val filterState by viewModel.filterState.collectAsStateWithLifecycle()
    val selectedLeagueId by viewModel.selectedLeagueId.collectAsStateWithLifecycle()
    val selectedSeason by viewModel.selectedSeason.collectAsStateWithLifecycle()
    val favoriteClubs by viewModel.favoriteClubs.collectAsStateWithLifecycle()
    val supportedClubs by viewModel.supportedClubs.collectAsStateWithLifecycle()
    val liveMatches by viewModel.liveMatches.collectAsStateWithLifecycle()
    var showMyClubsSheet by remember { mutableStateOf(false) }
    var showHubSheet by remember { mutableStateOf(false) }

    val lifecycleOwner = LocalLifecycleOwner.current
    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) viewModel.consumePendingInterstitial()
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    BoxWithConstraints(modifier = modifier.fillMaxSize()) {
        val isLandscape = maxHeight < 480.dp && maxWidth >= 480.dp
        val isGrid = maxWidth >= 600.dp && !isLandscape
        val isScrolled by remember {
            derivedStateOf {
                val hasContent = (uiState as? HomeState.Success)?.items?.isNotEmpty() == true
                val index = if (isGrid) gridState.firstVisibleItemIndex else listState.firstVisibleItemIndex
                val offset = if (isGrid) gridState.firstVisibleItemScrollOffset else listState.firstVisibleItemScrollOffset
                hasContent && (index > 0 || offset > 30)
            }
        }

        val shouldLoadMore = remember(uiState, isGrid) {
            derivedStateOf {
                val successState = uiState as? HomeState.Success
                val canLoadMore = successState?.canLoadMore == true
                val isLoadingMore = successState?.isLoadingMore == true
                val hasLoadMoreError = successState?.loadMoreError != null

                if (!canLoadMore || isLoadingMore || hasLoadMoreError) {
                    return@derivedStateOf false
                }

                val total = if (isGrid) gridState.layoutInfo.totalItemsCount else listState.layoutInfo.totalItemsCount
                val lastVisible = if (isGrid) {
                    gridState.layoutInfo.visibleItemsInfo.lastOrNull()?.index ?: 0
                } else {
                    listState.layoutInfo.visibleItemsInfo.lastOrNull()?.index ?: 0
                }

                val threshold = if (isGrid) 10 else 5
                total > 0 && lastVisible >= total - threshold
            }
        }

        LaunchedEffect(shouldLoadMore.value) {
            if (shouldLoadMore.value) viewModel.loadMore()
        }

        LaunchedEffect(isScrolled) { viewModel.setScrollToTopVisible(isScrolled) }
        LaunchedEffect(Unit) { viewModel.errorMessage.collect { message -> snackbarHostState.showSnackbar(message) } }
        LaunchedEffect(Unit) { viewModel.scrollToTopEvent.collect { if (isGrid) gridState.animateScrollToItem(0) else listState.animateScrollToItem(0) } }

        Scaffold(
            modifier = Modifier.fillMaxSize(),
            contentWindowInsets = WindowInsets(0, 0, 0, 0),
            snackbarHost = { SnackbarHost(hostState = snackbarHostState, modifier = Modifier.padding(bottom = 120.dp)) },
            topBar = {
                HomeScreenTopBar(
                    isWeb = isGrid,
                    isLandscape = isLandscape,
                    isPremium = isPremium,
                    favoriteClubsCount = favoriteClubs.size,
                    selectedSeason = selectedSeason,
                    onSeasonSelected = { viewModel.setSeason(it) },
                    onTitleTap = {
                        val now = Clock.System.now().toEpochMilliseconds()
                        if (now - lastTitleTapTime < 2000) {
                            titleTapCount++
                        } else {
                            titleTapCount = 1
                        }
                        lastTitleTapTime = now
                        if (titleTapCount >= 3) {
                            titleTapCount = 0
                            showDevScreen = true
                            coroutineScope.launch {
                                snackbarHostState.showSnackbar("Developer Mode Unlocked")
                            }
                        } else {
                            val remaining = 3 - titleTapCount
                            coroutineScope.launch {
                                snackbarHostState.showSnackbar("You are $remaining tap${if (remaining > 1) "s" else ""} away from Developer Options")
                            }
                        }
                    },
                    onShowMyClubs = { showMyClubsSheet = true },
                    onShowPaywall = {
                        viewModel.appAnalytics.trackPaywallView("home_topbar")
                        showPaywall = true
                    },
                    onShowFilter = { showFilterSheet = true },
                    isMerchandiseEnabled = isMerchandiseEnabled,
                    onNavigateToStore = onNavigateToStore,
                    onNavigateToSettings = onNavigateToSettings,
                    onOpenHub = { showHubSheet = true },
                )
            },
        ) { innerPadding ->
            Box(
                modifier = Modifier.fillMaxSize().padding(innerPadding),
                contentAlignment = Alignment.Center,
            ) {
                val items = (uiState as? HomeState.Success)?.items ?: emptyList()

                HomeScreenBody(
                    uiState = uiState,
                    items = items,
                    gridItems = items,
                    featuredHighlight = items.firstOrNull(),
                    isAdsRemoved = isAdsRemoved,
                    selectedLeagueId = selectedLeagueId,
                    isLandscape = isLandscape,
                    isGrid = isGrid,
                    isSpoilerFreeMode = isSpoilerFreeMode,
                    revealedItemIds = revealedItemIds,
                    onRevealItem = { id -> revealedItemIds = revealedItemIds + id },
                    onSeeAllLiveMatches = onNavigateToFixtures,
                    gridState = gridState,
                    listState = listState,
                    onVideoClick = onVideoClick,
                    viewModel = viewModel,
                )
            }
        }

        val isFilterSheetVisible by viewModel.showFilterSheet.collectAsStateWithLifecycle()
        val isMyClubsSheetVisible by viewModel.showMyClubsSheet.collectAsStateWithLifecycle()

        val offeringsError by viewModel.offeringsError.collectAsStateWithLifecycle()

        HomeScreenSheetHost(
            showPaywall = showPaywall,
            showFilterSheet = showFilterSheet || isFilterSheetVisible,
            showDevScreen = showDevScreen,
            showMyClubsSheet = showMyClubsSheet || isMyClubsSheetVisible,
            showHubSheet = showHubSheet,
            isPremium = isPremium,
            profile = profile,
            customerInfo = customerInfo,
            offerings = offerings,
            offeringsError = offeringsError,
            isBillingLoading = isBillingLoading,
            filterState = filterState,
            isLoadingMore = (uiState as? HomeState.Success)?.isLoadingMore == true,
            isDebugPremium = isDebugPremium,
            isForceNonPremium = isForceNonPremium,
            favoriteClubs = favoriteClubs,
            supportedClubs = supportedClubs,
            isMerchandiseEnabled = isMerchandiseEnabled,
            viewModel = viewModel,
            onSignIn = { viewModel.setVerifyingAuth(true); viewModel.signIn() },
            onDismissPaywall = { showPaywall = false },
            onDismissFilter = { showFilterSheet = false; viewModel.setFilterSheetVisible(false) },
            onDismissDev = { showDevScreen = false },
            onDismissMyClubs = { showMyClubsSheet = false; viewModel.setMyClubsSheetVisible(false) },
            onDismissHub = { showHubSheet = false },
            onNavigateToSettings = onNavigateToSettings,
            onNavigateToStore = onNavigateToStore,
            onOpenPaywallFromHub = {
                viewModel.appAnalytics.trackPaywallView("quick_hub")
                showHubSheet = false
                showPaywall = true
            },
        )
    }
}
