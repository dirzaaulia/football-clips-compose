package com.dirzaaulia.footballclips.ui.score

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.grid.LazyGridState
import androidx.compose.foundation.lazy.grid.rememberLazyGridState
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.listSaver
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.dirzaaulia.footballclips.data.model.HighlightUiItem
import com.dirzaaulia.footballclips.data.notification.rememberNotificationPermissionState
import com.dirzaaulia.footballclips.ui.components.common.EmptyState
import com.dirzaaulia.footballclips.ui.score.components.FixturesContentList
import com.dirzaaulia.footballclips.ui.score.components.FixturesLandscapeContent
import com.dirzaaulia.footballclips.ui.score.components.FixturesListSkeleton
import com.dirzaaulia.footballclips.ui.score.components.FixturesSheetHost
import com.dirzaaulia.footballclips.ui.score.components.MatchesTopBar
import org.koin.compose.viewmodel.koinViewModel

@OptIn(ExperimentalMaterial3Api::class, ExperimentalFoundationApi::class)
@Composable
fun MatchesAndHighlightsScreen(
    onVideoClick: (HighlightUiItem, onDismiss: (Boolean) -> Unit) -> Unit,
    modifier: Modifier = Modifier,
    onNavigateToSettings: () -> Unit = {},
    onOpenHub: () -> Unit = {},
    onShowPaywall: () -> Unit = {},
    viewModel: FixturesViewModel = koinViewModel(),
    listState: LazyListState = rememberLazyListState(),
    gridState: LazyGridState = rememberLazyGridState(),
) {
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    var revealedMatchIds by rememberSaveable(
        stateSaver = listSaver(save = { it.toList() }, restore = { it.toSet() }),
    ) { mutableStateOf(emptySet<Long>()) }
    var showMyClubsSheet by remember { mutableStateOf(false) }
    var showNotificationRationale by remember { mutableStateOf(false) }
    val snackbarHostState = remember { SnackbarHostState() }
    LaunchedEffect(viewModel) {
        viewModel.clubLimitEvent.collect { snackbarHostState.showSnackbar(it) }
    }
    MatchesScreenLayoutBox(
        viewModel = viewModel,
        uiState = uiState,
        listState = listState,
        gridState = gridState,
        revealedMatchIds = revealedMatchIds,
        onRevealMatch = { revealedMatchIds = revealedMatchIds + it },
        showMyClubsSheet = showMyClubsSheet,
        onOpenMyClubsSheet = { showMyClubsSheet = true },
        onDismissMyClubsSheet = { showMyClubsSheet = false },
        showNotificationRationale = showNotificationRationale,
        onShowNotificationRationale = { showNotificationRationale = true },
        onDismissNotificationRationale = { showNotificationRationale = false },
        snackbarHostState = snackbarHostState,
        onNavigateToSettings = onNavigateToSettings,
        onOpenHub = onOpenHub,
        onShowPaywall = onShowPaywall,
        onVideoClick = onVideoClick,
        modifier = modifier,
    )
}

@Composable
private fun MatchesScreenLayoutBox(
    viewModel: FixturesViewModel,
    uiState: ScoreState,
    listState: LazyListState,
    gridState: LazyGridState,
    revealedMatchIds: Set<Long>,
    onRevealMatch: (Long) -> Unit,
    showMyClubsSheet: Boolean,
    onOpenMyClubsSheet: () -> Unit,
    onDismissMyClubsSheet: () -> Unit,
    showNotificationRationale: Boolean,
    onShowNotificationRationale: () -> Unit,
    onDismissNotificationRationale: () -> Unit,
    snackbarHostState: SnackbarHostState,
    onNavigateToSettings: () -> Unit,
    onOpenHub: () -> Unit,
    onShowPaywall: () -> Unit,
    onVideoClick: (HighlightUiItem, (Boolean) -> Unit) -> Unit,
    modifier: Modifier = Modifier,
) {
    BoxWithConstraints(modifier = modifier.fillMaxSize()) {
        val isLandscape = maxHeight < 480.dp && maxWidth >= 480.dp
        val isGrid = maxWidth >= 600.dp && !isLandscape
        MatchesScrollTrackingEffects(viewModel, uiState, isGrid, gridState, listState)
        if (isLandscape) {
            MatchesLandscapeRouteHost(viewModel, uiState, revealedMatchIds, onRevealMatch, onOpenMyClubsSheet, gridState, onVideoClick, onNavigateToSettings)
        } else {
            MatchesPortraitOrGridScaffold(viewModel, uiState, isGrid, gridState, listState, revealedMatchIds, onRevealMatch, onOpenMyClubsSheet, onOpenHub, onShowPaywall, onVideoClick)
        }
        MatchesModalAndSnackbarHost(
            viewModel, showMyClubsSheet, onOpenMyClubsSheet, onDismissMyClubsSheet,
            showNotificationRationale, onShowNotificationRationale, onDismissNotificationRationale,
            snackbarHostState, Modifier.align(Alignment.BottomCenter),
        )
    }
}
