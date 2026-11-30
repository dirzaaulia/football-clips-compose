package com.dirzaaulia.footballclips.ui.score

import com.dirzaaulia.footballclips.data.model.remote.StandingDto
import com.dirzaaulia.footballclips.domain.model.Match
import kotlinx.collections.immutable.ImmutableList
import kotlinx.collections.immutable.persistentListOf

sealed interface StandingsState {
    data object Loading : StandingsState

    data class Success(
        val standings: ImmutableList<StandingDto>,
        val knockoutMatches: ImmutableList<Match> = persistentListOf(),
    ) : StandingsState

    data class Error(val message: String) : StandingsState
}
