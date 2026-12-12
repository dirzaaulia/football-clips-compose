package com.dirzaaulia.footballclips.ui.home

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyGridState
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.dirzaaulia.footballclips.data.model.HighlightUiItem
import com.dirzaaulia.footballclips.data.model.remote.BigLeague
import com.dirzaaulia.footballclips.data.model.uniqueId
import com.dirzaaulia.footballclips.ui.adaptive.AppWindowWidthClass
import com.dirzaaulia.footballclips.ui.adaptive.LocalWindowSizeProfile
import com.dirzaaulia.footballclips.ui.components.common.EmptyState

@Composable
internal fun HomeGridContent(
    items: List<HighlightUiItem>,
    gridItems: List<HighlightUiItem>,
    featuredHighlight: HighlightUiItem?,
    isAdsRemoved: Boolean,
    selectedLeagueId: Int?,
    isLoadingMore: Boolean = false,
    isSpoilerFreeMode: Boolean = false,
    revealedItemIds: Set<String> = emptySet(),
    onRevealItem: (String) -> Unit = {},
    onSeeAllLiveMatches: () -> Unit = {},
    gridState: LazyGridState,
    onLeagueSelected: (Int?, String?) -> Unit,
    onVideoClick: (HighlightUiItem, (Boolean) -> Unit) -> Unit,
    onResetFilters: () -> Unit,
    viewModel: HomeViewModel,
    modifier: Modifier = Modifier,
) {
    val competitions by viewModel.competitions.collectAsStateWithLifecycle()
    val liveMatches by viewModel.liveMatches.collectAsStateWithLifecycle()
    val favoriteClubs by viewModel.favoriteClubs.collectAsStateWithLifecycle()
    val supportedClubs by viewModel.supportedClubs.collectAsStateWithLifecycle()
    val filterState by viewModel.filterState.collectAsStateWithLifecycle()
    val minCellSize = if (LocalWindowSizeProfile.current.widthClass == AppWindowWidthClass.Medium) 220.dp else 260.dp
    val props = HomeFeedCommonProps(
        items, featuredHighlight, isAdsRemoved, isSpoilerFreeMode, revealedItemIds, liveMatches,
        favoriteClubs, supportedClubs, filterState.selectedLeagues, filterState.searchQuery,
        onRevealItem, onSeeAllLiveMatches, onVideoClick, onResetFilters, viewModel,
    )
    val loadMoreError = (viewModel.uiState.value as? HomeState.Success)?.loadMoreError
    HomeGridLazyBody(
        gridState, minCellSize, props, gridItems, competitions,
        selectedLeagueId, isAdsRemoved, isLoadingMore, loadMoreError, onLeagueSelected, modifier,
    )
}

@Composable
private fun HomeGridLazyBody(
    gridState: LazyGridState,
    minCellSize: androidx.compose.ui.unit.Dp,
    props: HomeFeedCommonProps,
    gridItems: List<HighlightUiItem>,
    competitions: List<BigLeague>,
    selectedLeagueId: Int?,
    isAdsRemoved: Boolean,
    isLoadingMore: Boolean,
    loadMoreError: String?,
    onLeagueSelected: (Int?, String?) -> Unit,
    modifier: Modifier = Modifier,
) {
    LazyVerticalGrid(
        columns = GridCells.Adaptive(minSize = minCellSize),
        state = gridState,
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(bottom = 90.dp, start = 16.dp, end = 16.dp, top = 8.dp),
        horizontalArrangement = Arrangement.spacedBy(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        val filterBlock: (@Composable () -> Unit)? = if (competitions.isNotEmpty()) {
            { HomeGridFilterBar(isAdsRemoved, selectedLeagueId, competitions, onLeagueSelected) }
        } else null
        homeGridHeaderItems(props = props, keyPrefix = "home-grid", filterContent = filterBlock)
        if (props.items.isEmpty()) {
            item(span = { GridItemSpan(maxLineSpan) }) {
                EmptyState("No Highlights Found", "Try selecting another league or check back later.", onActionClick = props.onResetFilters)
            }
        } else {
            items(items = gridItems, key = { it.uniqueId }) { item ->
                HighlightGridItem(item, props.revealedItemIds, props.isSpoilerFreeMode, props.viewModel, props.onVideoClick)
            }
        }
        homeGridFooterItems(isLoadingMore, loadMoreError, keyPrefix = "home-grid", onRetry = { props.viewModel.retryLoadMore() })
    }
}
