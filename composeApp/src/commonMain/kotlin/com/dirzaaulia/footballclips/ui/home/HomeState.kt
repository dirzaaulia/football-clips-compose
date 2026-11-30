package com.dirzaaulia.footballclips.ui.home

import com.dirzaaulia.footballclips.data.model.HighlightUiItem
import kotlinx.collections.immutable.ImmutableList

sealed interface HomeState {
    data object Loading : HomeState

    data class Success(
        val items: ImmutableList<HighlightUiItem>,
        val isAdsRemoved: Boolean,
        val canLoadMore: Boolean = false,
        val isLoadingMore: Boolean = false,
        val loadMoreError: String? = null,
    ) : HomeState

    data class Error(val message: String) : HomeState
}
