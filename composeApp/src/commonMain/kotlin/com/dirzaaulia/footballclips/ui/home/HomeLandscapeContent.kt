package com.dirzaaulia.footballclips.ui.home

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyGridState
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.grid.rememberLazyGridState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.dirzaaulia.footballclips.data.model.HighlightUiItem
import com.dirzaaulia.footballclips.data.model.remote.BigLeague
import com.dirzaaulia.footballclips.data.model.uniqueId
import com.dirzaaulia.footballclips.ui.components.common.EmptyState
import kotlinx.coroutines.launch

@Composable
internal fun HomeLandscapeContent(
    items: List<HighlightUiItem>,
    featuredHighlight: HighlightUiItem?,
    isAdsRemoved: Boolean,
    selectedLeagueId: Int?,
    isLoadingMore: Boolean,
    isSpoilerFreeMode: Boolean = false,
    revealedItemIds: Set<String> = emptySet(),
    onRevealItem: (String) -> Unit = {},
    onSeeAllLiveMatches: () -> Unit = {},
    onVideoClick: (HighlightUiItem, (Boolean) -> Unit) -> Unit,
    onLeagueSelected: (Int?, String?) -> Unit,
    onResetFilters: () -> Unit,
    viewModel: HomeViewModel,
    modifier: Modifier = Modifier,
) {
    val competitions by viewModel.competitions.collectAsStateWithLifecycle()
    val liveMatches by viewModel.liveMatches.collectAsStateWithLifecycle()
    val favoriteClubs by viewModel.favoriteClubs.collectAsStateWithLifecycle()
    val supportedClubs by viewModel.supportedClubs.collectAsStateWithLifecycle()
    val selectedCompetitionId by viewModel.selectedCompetitionId.collectAsStateWithLifecycle()
    val filterState by viewModel.filterState.collectAsStateWithLifecycle()
    val gridState = rememberLazyGridState()
    val props = HomeFeedCommonProps(
        items, featuredHighlight, isAdsRemoved, isSpoilerFreeMode, revealedItemIds, liveMatches,
        favoriteClubs, supportedClubs, filterState.selectedLeagues, filterState.searchQuery,
        onRevealItem, onSeeAllLiveMatches, onVideoClick, onResetFilters, viewModel,
    )
    HomeLandscapeRowBody(
        competitions = competitions,
        selectedCompKey = if (filterState.selectedLeagues.size > 1) "MULTI" else (selectedCompetitionId ?: selectedLeagueId?.toString()),
        gridState = gridState,
        props = props,
        isLoadingMore = isLoadingMore,
        onLeagueSelected = onLeagueSelected,
        modifier = modifier,
    )
}

@Composable
private fun HomeLandscapeRowBody(
    competitions: List<BigLeague>,
    selectedCompKey: String?,
    gridState: LazyGridState,
    props: HomeFeedCommonProps,
    isLoadingMore: Boolean,
    onLeagueSelected: (Int?, String?) -> Unit,
    modifier: Modifier = Modifier,
) {
    val scope = rememberCoroutineScope()
    val loadMoreError = (props.viewModel.uiState.value as? HomeState.Success)?.loadMoreError
    Row(modifier = modifier.fillMaxSize()) {
        CompetitionSideRail(
            competitions = competitions,
            selectedCompetitionId = selectedCompKey,
            onAllSelected = { props.onResetFilters(); scope.launch { gridState.animateScrollToItem(0) } },
            onCompetitionClick = { league, _ ->
                onLeagueSelected(league.leagueId, league.competitionId)
                scope.launch { gridState.animateScrollToItem(0) }
            },
        )
        HomeLandscapeGrid(gridState, props, isLoadingMore, loadMoreError, Modifier.weight(1f).fillMaxHeight())
    }
}

@Composable
private fun HomeLandscapeGrid(
    gridState: LazyGridState,
    props: HomeFeedCommonProps,
    isLoadingMore: Boolean,
    loadMoreError: String?,
    modifier: Modifier = Modifier,
) {
    LazyVerticalGrid(
        columns = GridCells.Fixed(2),
        state = gridState,
        modifier = modifier,
        contentPadding = PaddingValues(start = 12.dp, end = 16.dp, top = 8.dp, bottom = 48.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        homeGridHeaderItems(props = props, spanCount = 2, keyPrefix = "landscape")
        if (props.items.isEmpty()) {
            item(key = "landscape-empty-state", span = { GridItemSpan(2) }) {
                EmptyState("No Highlights Found", "Try selecting another league or check back later.", onActionClick = props.onResetFilters)
            }
        } else {
            items(items = props.items, key = { it.uniqueId }) { item ->
                HighlightGridItem(item, props.revealedItemIds, props.isSpoilerFreeMode, props.viewModel, props.onVideoClick)
            }
        }
        homeGridFooterItems(isLoadingMore, loadMoreError, spanCount = 2, keyPrefix = "landscape", onRetry = { props.viewModel.retryLoadMore() })
    }
}
