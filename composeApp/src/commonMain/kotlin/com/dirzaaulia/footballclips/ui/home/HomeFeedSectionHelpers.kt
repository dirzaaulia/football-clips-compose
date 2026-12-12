package com.dirzaaulia.footballclips.ui.home

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyGridItemSpanScope
import androidx.compose.foundation.lazy.grid.LazyGridScope
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.dirzaaulia.footballclips.data.model.HighlightUiItem
import com.dirzaaulia.footballclips.data.model.remote.BigLeague
import com.dirzaaulia.footballclips.data.model.remote.SupportedClub
import com.dirzaaulia.footballclips.domain.model.Match
import com.dirzaaulia.footballclips.ui.components.card.HeroCarousel
import com.dirzaaulia.footballclips.ui.components.common.ExpressiveLoadingIndicator
import com.dirzaaulia.footballclips.ui.components.filter.BigLeaguesQuickFilterBar

internal data class HomeFeedCommonProps(
    val items: List<HighlightUiItem>,
    val featuredHighlight: HighlightUiItem?,
    val isAdsRemoved: Boolean,
    val isSpoilerFreeMode: Boolean,
    val revealedItemIds: Set<String>,
    val liveMatches: List<Match>,
    val favoriteClubs: Set<String>,
    val supportedClubs: List<SupportedClub>,
    val selectedLeagues: Set<String>,
    val searchQuery: String,
    val onRevealItem: (String) -> Unit,
    val onSeeAllLiveMatches: () -> Unit,
    val onVideoClick: (HighlightUiItem, (Boolean) -> Unit) -> Unit,
    val onResetFilters: () -> Unit,
    val viewModel: HomeViewModel,
)

internal fun LazyGridScope.homeGridHeaderItems(
    props: HomeFeedCommonProps,
    spanCount: Int? = null,
    keyPrefix: String,
    filterContent: (@Composable () -> Unit)? = null,
) {
    val isMultiOrSearch = props.selectedLeagues.size > 1 || props.searchQuery.isNotBlank()
    val fullSpan: LazyGridItemSpanScope.() -> GridItemSpan =
        if (spanCount != null) ({ GridItemSpan(spanCount) }) else ({ GridItemSpan(maxLineSpan) })
    if (!isMultiOrSearch) homeGridLiveAndHeroItems(props, keyPrefix, fullSpan)
    if (isMultiOrSearch) {
        item(key = "$keyPrefix-multi-filter", span = fullSpan) {
            ActiveMultiLeagueFilterBar(props.selectedLeagues, props.searchQuery, { props.viewModel.setFilterSheetVisible(true) }, props.onResetFilters)
        }
    } else if (filterContent != null) {
        item(key = "$keyPrefix-filter-bar", span = fullSpan) { filterContent() }
    }
}

private fun LazyGridScope.homeGridLiveAndHeroItems(
    props: HomeFeedCommonProps,
    keyPrefix: String,
    fullSpan: LazyGridItemSpanScope.() -> GridItemSpan,
) {
    if (props.liveMatches.isNotEmpty()) {
        item(key = "$keyPrefix-live-matches", span = fullSpan) {
            HomeLiveMatchSection(
                props.liveMatches, props.favoriteClubs, props.supportedClubs,
                onMatchClick = { selected -> props.onVideoClick(selected) { props.viewModel.handleInterstitialAfterClick(it) } },
                onSeeAllClick = props.onSeeAllLiveMatches,
            )
        }
    }
    if (props.featuredHighlight != null) {
        item(key = "$keyPrefix-hero-carousel", span = fullSpan) {
            HeroCarousel(
                items = props.items,
                isAdsRemoved = props.isAdsRemoved,
                isSpoilerFreeMode = props.isSpoilerFreeMode,
                revealedItemIds = props.revealedItemIds,
                onRevealItem = props.onRevealItem,
                onVideoClick = { selected -> props.onVideoClick(selected) { props.viewModel.handleInterstitialAfterClick(it) } },
            )
        }
    }
}

internal fun LazyListScope.homeListHeaderItems(
    props: HomeFeedCommonProps,
    competitions: List<BigLeague>,
    selectedLeagueId: Int?,
    selectedCompetitionId: String?,
) {
    val isMultiOrSearch = props.selectedLeagues.size > 1 || props.searchQuery.isNotBlank()
    if (!isMultiOrSearch) homeListLiveAndHeroItems(props)
    if (isMultiOrSearch) {
        item(key = "active-multi-league-filter-bar") {
            ActiveMultiLeagueFilterBar(props.selectedLeagues, props.searchQuery, { props.viewModel.setFilterSheetVisible(true) }, props.onResetFilters)
        }
    } else if (competitions.isNotEmpty()) {
        item(key = "competition-horizontal-scroll") {
            BigLeaguesQuickFilterBar(
                selectedLeagueId = selectedLeagueId,
                selectedCompetitionId = selectedCompetitionId,
                onLeagueSelected = { leagueId, compId -> props.viewModel.selectLeague(leagueId, compId) },
                dynamicCompetitions = competitions,
                contentPadding = PaddingValues(horizontal = 0.dp, vertical = 2.dp),
            )
        }
    }
}

private fun LazyListScope.homeListLiveAndHeroItems(props: HomeFeedCommonProps) {
    if (props.liveMatches.isNotEmpty()) {
        item(key = "home-live-matches-strip") {
            HomeLiveMatchSection(
                props.liveMatches, props.favoriteClubs, props.supportedClubs,
                onMatchClick = { selected -> props.onVideoClick(selected) { props.viewModel.handleInterstitialAfterClick(it) } },
                onSeeAllClick = props.onSeeAllLiveMatches,
            )
        }
    }
    if (props.featuredHighlight != null) {
        item(key = "home-hero-carousel") {
            HeroCarousel(
                items = props.items,
                isAdsRemoved = props.isAdsRemoved,
                isSpoilerFreeMode = props.isSpoilerFreeMode,
                revealedItemIds = props.revealedItemIds,
                onRevealItem = props.onRevealItem,
                onVideoClick = { selected -> props.onVideoClick(selected) { props.viewModel.handleInterstitialAfterClick(it) } },
            )
        }
    }
}

internal fun LazyGridScope.homeGridFooterItems(
    isLoadingMore: Boolean,
    loadMoreError: String?,
    spanCount: Int? = null,
    keyPrefix: String,
    onRetry: () -> Unit,
) {
    val fullSpan: LazyGridItemSpanScope.() -> GridItemSpan =
        if (spanCount != null) ({ GridItemSpan(spanCount) }) else ({ GridItemSpan(maxLineSpan) })
    if (isLoadingMore && loadMoreError == null) {
        item(key = "$keyPrefix-loading-more", span = fullSpan) { HomeLoadMoreIndicator() }
    } else if (loadMoreError != null) {
        item(key = "$keyPrefix-load-more-error", span = fullSpan) { HomeLoadMoreErrorRetry(loadMoreError, onRetry) }
    }
}

internal fun LazyListScope.homeListFooterItems(
    isLoadingMore: Boolean,
    loadMoreError: String?,
    onRetry: () -> Unit,
) {
    if (isLoadingMore && loadMoreError == null) {
        item(key = "loading-more-indicator") { HomeLoadMoreIndicator() }
    } else if (loadMoreError != null) {
        item(key = "load-more-error-retry") { HomeLoadMoreErrorRetry(loadMoreError, onRetry) }
    }
}

@Composable
internal fun HomeLoadMoreIndicator() {
    Box(modifier = Modifier.fillMaxWidth().padding(16.dp), contentAlignment = Alignment.Center) {
        ExpressiveLoadingIndicator(modifier = Modifier.size(36.dp), strokeWidth = 4.dp)
    }
}

@Composable
internal fun HomeLoadMoreErrorRetry(error: String, onRetry: () -> Unit) {
    Column(modifier = Modifier.fillMaxWidth().padding(16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Text(text = error, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.error)
        Spacer(modifier = Modifier.height(8.dp))
        OutlinedButton(onClick = onRetry) { Text("Retry") }
    }
}

internal fun HomeViewModel.handleInterstitialAfterClick(isJumping: Boolean) {
    setPendingInterstitial(true)
    if (!isJumping) consumePendingInterstitial()
}
