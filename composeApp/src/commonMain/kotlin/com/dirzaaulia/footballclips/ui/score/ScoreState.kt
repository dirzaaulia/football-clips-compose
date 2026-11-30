package com.dirzaaulia.footballclips.ui.score

import com.dirzaaulia.footballclips.data.model.HighlightUiItem

sealed interface ScoreState {
    data object Loading : ScoreState
    data class Success(
        val matches: List<HighlightUiItem>,
        val isAdsRemoved: Boolean,
    ) : ScoreState
    data class Error(val message: String) : ScoreState
}

enum class MatchStatusFilter(val label: String) {
    ALL("All"),
    LIVE("Live"),
    FINISHED("Finished"),
    UPCOMING("Upcoming"),
}
