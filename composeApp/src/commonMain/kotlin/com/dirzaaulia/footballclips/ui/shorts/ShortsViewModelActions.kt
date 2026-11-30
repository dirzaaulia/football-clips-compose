package com.dirzaaulia.footballclips.ui.shorts

import androidx.lifecycle.viewModelScope
import com.dirzaaulia.footballclips.data.analytics.trackShortsSwipe
import com.dirzaaulia.footballclips.data.model.NetworkResult
import com.dirzaaulia.footballclips.domain.model.FootballShort
import kotlinx.coroutines.launch

internal fun ShortsViewModel.loadMoreShorts() {
    val current = _uiState.value as? ShortsUiState.Success ?: return
    if (isLoadingMore) return
    isLoadingMore = true
    viewModelScope.launch {
        try {
            if (hasMoreData) {
                when (val res = loadShortsFeed(current.selectedCategory, 20, currentOffset)) {
                    is NetworkResult.Success -> handleMoreSuccess(current, res.data)
                    else -> triggerLoopFallback(current)
                }
            } else {
                triggerLoopFallback(current)
            }
        } finally {
            isLoadingMore = false
        }
    }
}

private fun ShortsViewModel.handleMoreSuccess(current: ShortsUiState.Success, data: List<FootballShort>) {
    if (data.isNotEmpty()) {
        cachedShorts.addAll(data)
        currentOffset += data.size
        hasMoreData = data.size >= 20
        _uiState.value = current.copy(items = appendShortsFeedItems(current.items, data, isAdsRemoved.value))
    } else {
        hasMoreData = false
        triggerLoopFallback(current)
    }
}

private fun ShortsViewModel.triggerLoopFallback(current: ShortsUiState.Success) {
    _uiState.value = current.copy(items = createLoopFallbackBatch(cachedShorts, current.items, isAdsRemoved.value))
}

internal fun ShortsViewModel.updatePageIndex(index: Int) = updateSuccess {
    val item = it.items.getOrNull(index) as? ShortsFeedItem.Video
    if (item != null && index != it.currentVideoIndex) {
        appAnalytics?.trackShortsSwipe(
            videoId = item.short.youtubeVideoId,
            title = item.short.title,
            direction = if (index > it.currentVideoIndex) "next" else "prev",
        )
    }
    it.copy(currentVideoIndex = index, isPlaying = true)
}
