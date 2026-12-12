package com.dirzaaulia.footballclips.ui.score

import androidx.lifecycle.viewModelScope
import com.dirzaaulia.footballclips.data.model.NetworkResult
import com.dirzaaulia.footballclips.data.model.remote.MatchDto
import com.dirzaaulia.footballclips.domain.model.Match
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
        val matchRes = oracleVmRepository.getMatches(competitionId = compId, limit = 300, ascending = true, season = season)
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
        _standingsState.value = when {
            isCup -> resolveCupStandingsState(matchRes, matches)
            isHybrid -> resolveHybridStandingsState(compId, season, matches)
            else -> resolveLeagueStandingsState(compId, season)
        }
    }
}

private fun resolveCupStandingsState(
    matchRes: NetworkResult<List<MatchDto>>,
    matches: List<Match>,
): StandingsState = when (matchRes) {
    is NetworkResult.Success -> StandingsState.Success(persistentListOf(), matches.toImmutableList())
    is NetworkResult.Error -> StandingsState.Error("Error ${matchRes.code}: ${matchRes.message}")
    is NetworkResult.Exception -> StandingsState.Error(matchRes.e.message ?: "Failed to load cup matches")
}

private suspend fun StandingsViewModel.resolveHybridStandingsState(
    compId: String,
    season: Int,
    matches: List<Match>,
): StandingsState {
    val standingsRes = oracleVmRepository.getStandings(compId, season)
    val standings = if (standingsRes is NetworkResult.Success) deduplicateStandings(standingsRes.data) else emptyList()
    return if (standings.isEmpty() && matches.isEmpty() && standingsRes is NetworkResult.Error) {
        StandingsState.Error("Error ${standingsRes.code}: ${standingsRes.message}")
    } else {
        StandingsState.Success(standings.toImmutableList(), matches.toImmutableList())
    }
}

private suspend fun StandingsViewModel.resolveLeagueStandingsState(
    compId: String,
    season: Int,
): StandingsState = when (val res = oracleVmRepository.getStandings(compId, season)) {
    is NetworkResult.Success -> StandingsState.Success(deduplicateStandings(res.data).toImmutableList(), persistentListOf())
    is NetworkResult.Error -> StandingsState.Error("Error ${res.code}: ${res.message}")
    is NetworkResult.Exception -> StandingsState.Error(res.e.message ?: "Failed to load standings")
}
