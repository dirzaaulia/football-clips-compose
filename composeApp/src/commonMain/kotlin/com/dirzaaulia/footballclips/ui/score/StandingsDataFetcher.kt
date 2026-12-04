package com.dirzaaulia.footballclips.ui.score

import androidx.lifecycle.viewModelScope
import com.dirzaaulia.footballclips.data.model.NetworkResult
import com.dirzaaulia.footballclips.domain.model.toMatch
import kotlinx.collections.immutable.persistentListOf
import kotlinx.collections.immutable.toImmutableList
import kotlinx.coroutines.launch

fun StandingsViewModel.getStandings(
    competitionId: String? = selectedCompetitionId.value,
    season: Int = selectedSeason.value,
) {
    val compId = competitionId ?: "PL"
    standingsJob?.cancel()
    standingsJob = viewModelScope.launch {
        _standingsState.value = StandingsState.Loading
        val matchRes = oracleVmRepository.getMatches(
            competitionId = compId,
            limit = 300,
            ascending = true,
            season = season,
        )
        val matches = if (matchRes is NetworkResult.Success) {
            matchRes.data.map { it.toMatch(oracleVmRepository.getCompetitionEmblem(it.competitionId)) }
        } else {
            emptyList()
        }
        val hasKnockouts = matches.any { it.roundName != null && !it.roundName.contains("Regular", ignoreCase = true) }
        val hasLeaguePhase = matches.any { it.matchday != null }
        val compDef = oracleVmRepository.competitions.value.firstOrNull { it.id.equals(compId, ignoreCase = true) }
        val isCup = (compDef?.isCup == true) || (hasKnockouts && !hasLeaguePhase)
        val isHybrid = (compDef?.isHybrid == true || compDef?.isInternational == true) || (hasKnockouts && hasLeaguePhase)

        when {
            isCup -> when (matchRes) {
                is NetworkResult.Success -> _standingsState.value = StandingsState.Success(
                    standings = persistentListOf(),
                    knockoutMatches = matches.toImmutableList(),
                )
                is NetworkResult.Error -> _standingsState.value = StandingsState.Error("Error ${matchRes.code}: ${matchRes.message}")
                is NetworkResult.Exception -> _standingsState.value = StandingsState.Error(matchRes.e.message ?: "Failed to load cup matches")
            }
            isHybrid -> {
                val standingsRes = oracleVmRepository.getStandings(compId, season)
                val standings = if (standingsRes is NetworkResult.Success) deduplicateStandings(standingsRes.data) else emptyList()
                if (standings.isEmpty() && matches.isEmpty() && standingsRes is NetworkResult.Error) {
                    _standingsState.value = StandingsState.Error("Error ${standingsRes.code}: ${standingsRes.message}")
                } else {
                    _standingsState.value = StandingsState.Success(
                        standings = standings.toImmutableList(),
                        knockoutMatches = matches.toImmutableList(),
                    )
                }
            }
            else -> when (val res = oracleVmRepository.getStandings(compId, season)) {
                is NetworkResult.Success -> _standingsState.value = StandingsState.Success(
                    standings = deduplicateStandings(res.data).toImmutableList(),
                    knockoutMatches = persistentListOf(),
                )
                is NetworkResult.Error -> _standingsState.value = StandingsState.Error("Error ${res.code}: ${res.message}")
                is NetworkResult.Exception -> _standingsState.value = StandingsState.Error(res.e.message ?: "Failed to load standings")
            }
        }
    }
}
