package com.dirzaaulia.footballclips.ui.home

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.items
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.dirzaaulia.footballclips.data.model.HighlightUiItem
import com.dirzaaulia.footballclips.data.model.remote.BigLeague
import com.dirzaaulia.footballclips.data.model.uniqueId
import com.dirzaaulia.footballclips.ui.components.common.EmptyState

@Composable
internal fun HomeListContent(
    items: List<HighlightUiItem>,
    featuredHighlight: HighlightUiItem?,
    isAdsRemoved: Boolean,
    isLoadingMore: Boolean,
    isSpoilerFreeMode: Boolean = false,
    revealedItemIds: Set<String> = emptySet(),
    onRevealItem: (String) -> Unit = {},
    onSeeAllLiveMatches: () -> Unit = {},
    listState: LazyListState,
    onVideoClick: (HighlightUiItem, (Boolean) -> Unit) -> Unit,
    onResetFilters: () -> Unit,
    viewModel: HomeViewModel,
) {
    val liveMatches by viewModel.liveMatches.collectAsStateWithLifecycle()
    val favoriteClubs by viewModel.favoriteClubs.collectAsStateWithLifecycle()
    val supportedClubs by viewModel.supportedClubs.collectAsStateWithLifecycle()
    val competitions by viewModel.competitions.collectAsStateWithLifecycle()
    val selectedCompetitionId by viewModel.selectedCompetitionId.collectAsStateWithLifecycle()
    val selectedLeagueId by viewModel.selectedLeagueId.collectAsStateWithLifecycle()
    val filterState by viewModel.filterState.collectAsStateWithLifecycle()
    val props = HomeFeedCommonProps(
        items, featuredHighlight, isAdsRemoved, isSpoilerFreeMode, revealedItemIds, liveMatches,
        favoriteClubs, supportedClubs, filterState.selectedLeagues, filterState.searchQuery,
        onRevealItem, onSeeAllLiveMatches, onVideoClick, onResetFilters, viewModel,
    )
    HomeListBody(
        listState, props, competitions, selectedLeagueId, selectedCompetitionId,
        isLoadingMore, (viewModel.uiState.value as? HomeState.Success)?.loadMoreError,
    )
}

@Composable
private fun HomeListBody(
    listState: LazyListState,
    props: HomeFeedCommonProps,
    competitions: List<BigLeague>,
    selectedLeagueId: Int?,
    selectedCompetitionId: String?,
    isLoadingMore: Boolean,
    loadMoreError: String?,
) {
    LazyColumn(
        state = listState,
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(bottom = 90.dp, start = 16.dp, end = 16.dp, top = 8.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        homeListHeaderItems(props, competitions, selectedLeagueId, selectedCompetitionId)
        if (props.items.isEmpty()) {
            item(key = "empty-highlights-state") {
                EmptyState("No Highlights Found", "Try selecting another league or check back later.", onActionClick = props.onResetFilters)
            }
        } else {
            items(items = props.items, key = { it.uniqueId }) { item ->
                HighlightItemRow(item, props.revealedItemIds, props.isSpoilerFreeMode, props.viewModel, props.onVideoClick)
            }
        }
        homeListFooterItems(isLoadingMore, loadMoreError, onRetry = { props.viewModel.retryLoadMore() })
    }
}
