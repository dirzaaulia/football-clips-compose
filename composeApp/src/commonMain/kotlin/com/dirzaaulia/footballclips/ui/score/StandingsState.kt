package com.dirzaaulia.footballclips.ui.score

import com.dirzaaulia.footballclips.data.model.remote.StandingDto
import com.dirzaaulia.footballclips.domain.model.Match

sealed interface StandingsState {
    data object Loading : StandingsState
    data class Success(
        val standings: List<StandingDto>,
        val knockoutMatches: List<Match> = emptyList(),
    ) : StandingsState
    data class Error(val message: String) : StandingsState
}
