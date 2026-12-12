package com.dirzaaulia.footballclips.ui.score

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.grid.LazyGridState
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.dirzaaulia.footballclips.data.model.HighlightUiItem
import com.dirzaaulia.footballclips.data.model.remote.BigLeague
import com.dirzaaulia.footballclips.data.model.remote.SupportedClub
import com.dirzaaulia.footballclips.data.notification.rememberNotificationPermissionState
import com.dirzaaulia.footballclips.ui.components.common.EmptyState
import com.dirzaaulia.footballclips.ui.score.components.FixturesContentList
import com.dirzaaulia.footballclips.ui.score.components.FixturesLandscapeContent
import com.dirzaaulia.footballclips.ui.score.components.FixturesListSkeleton
import com.dirzaaulia.footballclips.ui.score.components.FixturesSheetHost
import com.dirzaaulia.footballclips.ui.score.components.MatchesTopBar

@Composable
internal fun MatchesScrollTrackingEffects(
    viewModel: FixturesViewModel,
    uiState: ScoreState,
    isGrid: Boolean,
    gridState: LazyGridState,
    listState: LazyListState,
) {
    val isScrolled by remember {
        derivedStateOf {
            val hasMatches = (uiState as? ScoreState.Success)?.matches?.isNotEmpty() == true
            val index = if (isGrid) gridState.firstVisibleItemIndex else listState.firstVisibleItemIndex
            val offset = if (isGrid) gridState.firstVisibleItemScrollOffset else listState.firstVisibleItemScrollOffset
            hasMatches && (index > 0 || offset > 30)
        }
    }
    LaunchedEffect(isScrolled) { viewModel.setScrollToTopVisible(isScrolled) }
    LaunchedEffect(Unit) {
        viewModel.scrollToTopEvent.collect { if (isGrid) gridState.animateScrollToItem(0) else listState.animateScrollToItem(0) }
    }
}

@Composable
internal fun MatchesLandscapeRouteHost(
    viewModel: FixturesViewModel,
    uiState: ScoreState,
    revealedMatchIds: Set<Long>,
    onRevealMatch: (Long) -> Unit,
    onOpenMyClubsSheet: () -> Unit,
    gridState: LazyGridState,
    onVideoClick: (HighlightUiItem, (Boolean) -> Unit) -> Unit,
    onNavigateToSettings: () -> Unit,
) {
    val selectedDate by viewModel.selectedDate.collectAsStateWithLifecycle()
    val selectedCompetitionId by viewModel.selectedCompetitionId.collectAsStateWithLifecycle()
    val favoriteClubs by viewModel.favoriteClubs.collectAsStateWithLifecycle()
    val supportedClubs by viewModel.supportedClubs.collectAsStateWithLifecycle()
    val isMyClubsActive by viewModel.isMyClubsFilterActive.collectAsStateWithLifecycle()
    val isSpoilerFreeMode by viewModel.isSpoilerFreeMode.collectAsStateWithLifecycle()
    FixturesLandscapeContent(
        uiState, viewModel.availableDates, selectedDate, viewModel::selectDate,
        selectedCompetitionId, { _, compId -> viewModel.selectCompetition(compId) },
        favoriteClubs, supportedClubs, isMyClubsActive, { viewModel.toggleMyClubsFilter() },
        onOpenMyClubsSheet, isSpoilerFreeMode, revealedMatchIds, onRevealMatch,
        gridState, onVideoClick, viewModel, onNavigateToSettings,
    )
}

@Composable
internal fun MatchesModalAndSnackbarHost(
    viewModel: FixturesViewModel,
    showMyClubsSheet: Boolean,
    onOpenMyClubsSheet: () -> Unit,
    onDismissMyClubsSheet: () -> Unit,
    showNotificationRationale: Boolean,
    onShowNotificationRationale: () -> Unit,
    onDismissNotificationRationale: () -> Unit,
    snackbarHostState: SnackbarHostState,
    snackbarModifier: Modifier,
) {
    val dynamicCompetitions by viewModel.competitions.collectAsStateWithLifecycle()
    val selectedCompetitionId by viewModel.selectedCompetitionId.collectAsStateWithLifecycle()
    val selectedDate by viewModel.selectedDate.collectAsStateWithLifecycle()
    val favoriteClubs by viewModel.favoriteClubs.collectAsStateWithLifecycle()
    val supportedClubs by viewModel.supportedClubs.collectAsStateWithLifecycle()
    val isMyClubsActive by viewModel.isMyClubsFilterActive.collectAsStateWithLifecycle()
    val isLiveOnlyActive by viewModel.isLiveOnlyFilterActive.collectAsStateWithLifecycle()
    val selectedStatusFilter by viewModel.selectedStatusFilter.collectAsStateWithLifecycle()
    val liveMatchCount by viewModel.liveMatchCount.collectAsStateWithLifecycle()
    val selectedSeason by viewModel.selectedSeason.collectAsStateWithLifecycle()
    val showFilterSheet by viewModel.showFilterSheet.collectAsStateWithLifecycle()
    val isMyClubsSheetVisible by viewModel.showMyClubsSheet.collectAsStateWithLifecycle()
    val isPro by viewModel.isAdsRemoved.collectAsStateWithLifecycle()
    val permissionState = rememberNotificationPermissionState()
    FixturesSheetHost(
        viewModel, showFilterSheet, showMyClubsSheet || isMyClubsSheetVisible, showNotificationRationale,
        permissionState, selectedDate, selectedSeason, selectedStatusFilter, isLiveOnlyActive, liveMatchCount,
        selectedCompetitionId, dynamicCompetitions, isMyClubsActive, favoriteClubs, supportedClubs, isPro,
        onOpenMyClubsSheet, { onDismissMyClubsSheet(); viewModel.setMyClubsSheetVisible(false) },
        onShowNotificationRationale, onDismissNotificationRationale,
    )
    SnackbarHost(snackbarHostState, snackbarModifier.padding(bottom = 84.dp))
}

@Composable
internal fun MatchesPortraitOrGridScaffold(
    viewModel: FixturesViewModel,
    uiState: ScoreState,
    isGrid: Boolean,
    gridState: LazyGridState,
    listState: LazyListState,
    revealedMatchIds: Set<Long>,
    onRevealMatch: (Long) -> Unit,
    onOpenMyClubsSheet: () -> Unit,
    onOpenHub: () -> Unit,
    onShowPaywall: () -> Unit,
    onVideoClick: (HighlightUiItem, (Boolean) -> Unit) -> Unit,
) {
    val dynamicCompetitions by viewModel.competitions.collectAsStateWithLifecycle()
    val selectedCompetitionId by viewModel.selectedCompetitionId.collectAsStateWithLifecycle()
    val isSpoilerFreeMode by viewModel.isSpoilerFreeMode.collectAsStateWithLifecycle()
    val favoriteClubs by viewModel.favoriteClubs.collectAsStateWithLifecycle()
    val supportedClubs by viewModel.supportedClubs.collectAsStateWithLifecycle()
    Scaffold(
        modifier = Modifier.fillMaxSize(),
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        topBar = { MatchesTopBarHost(viewModel, isGrid, onOpenMyClubsSheet, onOpenHub, onShowPaywall) },
    ) { innerPadding ->
        MatchesScaffoldBodyContent(
            uiState, isGrid, gridState, listState, favoriteClubs, supportedClubs,
            isSpoilerFreeMode, revealedMatchIds, dynamicCompetitions, selectedCompetitionId,
            onRevealMatch, onVideoClick, { viewModel.getMatches() }, Modifier.fillMaxSize().padding(innerPadding),
        )
    }
}

@Composable
private fun MatchesTopBarHost(
    viewModel: FixturesViewModel,
    isGrid: Boolean,
    onOpenMyClubsSheet: () -> Unit,
    onOpenHub: () -> Unit,
    onShowPaywall: () -> Unit,
) {
    val dynamicCompetitions by viewModel.competitions.collectAsStateWithLifecycle()
    val selectedCompetitionId by viewModel.selectedCompetitionId.collectAsStateWithLifecycle()
    val selectedDate by viewModel.selectedDate.collectAsStateWithLifecycle()
    val isSpoilerFreeMode by viewModel.isSpoilerFreeMode.collectAsStateWithLifecycle()
    val favoriteClubs by viewModel.favoriteClubs.collectAsStateWithLifecycle()
    val isMyClubsActive by viewModel.isMyClubsFilterActive.collectAsStateWithLifecycle()
    val isLiveOnlyActive by viewModel.isLiveOnlyFilterActive.collectAsStateWithLifecycle()
    val selectedStatusFilter by viewModel.selectedStatusFilter.collectAsStateWithLifecycle()
    val liveMatchCount by viewModel.liveMatchCount.collectAsStateWithLifecycle()
    val selectedSeason by viewModel.selectedSeason.collectAsStateWithLifecycle()
    val isPremium by viewModel.isPremium.collectAsStateWithLifecycle()
    MatchesTopBar(
        isWeb = isGrid, isPremium = isPremium, isSpoilerFreeMode = isSpoilerFreeMode,
        onToggleSpoilerFree = { viewModel.toggleSpoilerFreeMode() },
        favoriteClubsCount = favoriteClubs.size, isMyClubsActive = isMyClubsActive,
        onToggleMyClubs = { viewModel.toggleMyClubsFilter() }, onOpenMyClubsSheet = onOpenMyClubsSheet,
        isLiveOnlyActive = isLiveOnlyActive, onToggleLiveOnly = { viewModel.toggleLiveOnlyFilter() },
        liveMatchCount = liveMatchCount, dates = viewModel.availableDates, selectedDate = selectedDate,
        onDateSelected = viewModel::selectDate, selectedCompetitionId = selectedCompetitionId,
        onLeagueSelected = { _, compId -> viewModel.selectCompetition(compId) },
        dynamicCompetitions = dynamicCompetitions, selectedSeason = selectedSeason,
        onSeasonSelected = viewModel::setSeason, selectedStatusFilter = selectedStatusFilter,
        onStatusFilterSelected = viewModel::selectStatusFilter, onOpenHub = onOpenHub, onShowPaywall = onShowPaywall,
    )
}

@Composable
private fun MatchesScaffoldBodyContent(
    uiState: ScoreState,
    isGrid: Boolean,
    gridState: LazyGridState,
    listState: LazyListState,
    favoriteClubs: Set<String>,
    supportedClubs: List<SupportedClub>,
    isSpoilerFreeMode: Boolean,
    revealedMatchIds: Set<Long>,
    dynamicCompetitions: List<BigLeague>,
    selectedCompetitionId: String?,
    onRevealMatch: (Long) -> Unit,
    onVideoClick: (HighlightUiItem, (Boolean) -> Unit) -> Unit,
    onRetry: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Box(modifier = modifier, contentAlignment = Alignment.Center) {
        when (uiState) {
            is ScoreState.Loading -> FixturesListSkeleton(modifier = Modifier.fillMaxSize())
            is ScoreState.Error -> EmptyState("Failed to Load Matches", uiState.message, onActionClick = onRetry, actionText = "Try Again")
            is ScoreState.Success -> if (uiState.matches.isEmpty()) {
                EmptyState("No Matches Scheduled", "Try selecting a different date or competition.")
            } else {
                FixturesContentList(
                    isGrid, uiState.matches, gridState, listState, favoriteClubs, supportedClubs,
                    isSpoilerFreeMode, revealedMatchIds, onRevealMatch, onVideoClick,
                    isAdsRemoved = uiState.isAdsRemoved,
                    dynamicCompetitions = dynamicCompetitions,
                    selectedCompetitionId = selectedCompetitionId,
                )
            }
        }
    }
}
