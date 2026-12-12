package com.dirzaaulia.footballclips.ui.score

import androidx.lifecycle.viewModelScope
import com.dirzaaulia.footballclips.data.model.HighlightUiItem
import com.dirzaaulia.footballclips.data.model.NetworkResult
import com.dirzaaulia.footballclips.data.model.remote.isMatchForFavoriteClubs
import com.dirzaaulia.footballclips.domain.model.Match
import com.dirzaaulia.footballclips.domain.model.toMatch
import kotlinx.collections.immutable.ImmutableList
import kotlinx.collections.immutable.toImmutableList
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.datetime.DateTimeUnit
import kotlinx.datetime.LocalDate
import kotlinx.datetime.plus

fun FixturesViewModel.initializeFixturesFeed() {
    viewModelScope.launch {
        oracleVmRepository.refreshClubs()
        oracleVmRepository.refreshCompetitions()
    }
    _selectedDate.value = availableDates.firstOrNull { it.isToday }?.date
    observeAdsRemoved()
    startLiveSyncTicker()
    viewModelScope.launch {
        preferenceManager.selectedSeason
            .distinctUntilChanged()
            .collectLatest { season -> getMatches(season = season) }
    }
}

fun FixturesViewModel.selectCompetition(competitionId: String?) {
    val normalized = competitionId?.takeIf { it.isNotBlank() }
    if (selectedCompetitionId.value == normalized) return
    _selectedCompetitionId.value = normalized
    getMatches()
}

fun FixturesViewModel.selectDate(date: String?) {
    if (selectedDate.value == date) return
    _selectedDate.value = date
    getMatches()
}

fun FixturesViewModel.getMatches(
    silent: Boolean = false,
    season: Int = selectedSeason.value,
) {
    if (!silent) _uiState.value = ScoreState.Loading
    matchesJob?.cancel()
    matchesJob = viewModelScope.launch {
        try {
            loadMatchesForSeason(silent, season)
        } catch (e: kotlinx.coroutines.CancellationException) {
            throw e
        } catch (t: Throwable) {
            if (!silent || _uiState.value !is ScoreState.Success) {
                _uiState.value = ScoreState.Error("Critical Error: ${t.message}")
            }
        }
    }
}

private suspend fun FixturesViewModel.loadMatchesForSeason(silent: Boolean, season: Int) {
    val isArchiveSeason = season != 2026
    val selectedDateStr = selectedDate.value
    val statusFilter = selectedStatusFilter.value
    val isLiveOnly = isLiveOnlyFilterActive.value || statusFilter == MatchStatusFilter.LIVE
    val (startDate, endDate) = resolveDateRange(isArchiveSeason, selectedDateStr, isLiveOnly)
    val result = if (isLiveOnly && !isArchiveSeason) {
        oracleVmRepository.getLiveMatches()
    } else {
        oracleVmRepository.getMatches(
            competitionId = selectedCompetitionId.value,
            excludeStatus = null,
            startDate = startDate,
            endDate = endDate,
            ascending = !isArchiveSeason,
            limit = if (isArchiveSeason) 50 else 200,
            season = season,
        )
    }
    handleMatchesFetchResult(result, silent, isArchiveSeason, isLiveOnly, selectedDateStr, statusFilter)
}

private suspend fun FixturesViewModel.handleMatchesFetchResult(
    result: NetworkResult<List<com.dirzaaulia.footballclips.data.model.remote.MatchDto>>,
    silent: Boolean,
    isArchiveSeason: Boolean,
    isLiveOnly: Boolean,
    selectedDateStr: String?,
    statusFilter: MatchStatusFilter,
) {
    when (result) {
        is NetworkResult.Success -> {
            val baseMatches = result.data.map { it.toMatch(oracleVmRepository.getCompetitionEmblem(it.competitionId)) }
            val isToday = selectedDateStr == availableDates.firstOrNull { it.isToday }?.date
            val merged = mergeWithLiveMatches(baseMatches, isArchiveSeason, isLiveOnly, isToday, selectedDateStr)
            val filtered = filterAndSortMatches(
                merged = merged,
                selectedComp = selectedCompetitionId.value?.takeIf { it.isNotBlank() },
                isArchiveSeason = isArchiveSeason,
                isLiveOnly = isLiveOnly,
                selDate = selectedDateStr,
                statusFilter = statusFilter,
                isMyClubsOnly = isMyClubsFilterActive.value,
                favIds = favoriteClubs.value,
                clubs = supportedClubs.value,
            ).map { HighlightUiItem.OracleMatch(it) }
            val adsRemoved = isAdsRemoved.value
            _uiState.value = ScoreState.Success(buildFixtureListWithAds(filtered, adsRemoved), adsRemoved)
        }
        is NetworkResult.Error -> if (!silent || _uiState.value !is ScoreState.Success) {
            _uiState.value = ScoreState.Error("Error: ${result.code} - ${result.message}")
        }
        is NetworkResult.Exception -> if (!silent || _uiState.value !is ScoreState.Success) {
            _uiState.value = ScoreState.Error("Exception: ${result.e.message}")
        }
    }
}

private suspend fun FixturesViewModel.mergeWithLiveMatches(
    baseMatches: List<Match>,
    isArchiveSeason: Boolean,
    isLiveOnly: Boolean,
    isToday: Boolean,
    selectedDateStr: String?,
): List<Match> {
    if (isArchiveSeason || isLiveOnly || (!isToday && selectedDateStr != null)) return baseMatches
    val liveRes = oracleVmRepository.getLiveMatches()
    if (liveRes !is NetworkResult.Success) return baseMatches
    val liveList = liveRes.data.map { it.toMatch(oracleVmRepository.getCompetitionEmblem(it.competitionId)) }
    val liveIds = liveList.map { it.id }.toSet()
    return baseMatches.filter { it.id !in liveIds } + liveList
}

fun FixturesViewModel.buildFixtureListWithAds(
    items: List<HighlightUiItem>,
    isAdsRemoved: Boolean,
): ImmutableList<HighlightUiItem> {
    if (items.isEmpty() || isAdsRemoved) return items.toImmutableList()
    val result = mutableListOf<HighlightUiItem>()
    for (i in items.indices) {
        result.add(items[i])
        if ((i + 1) % 6 == 0 && i < items.size - 1) {
            result.add(HighlightUiItem.BannerAd("fixture-ad-${i / 6}"))
        }
    }
    return result.toImmutableList()
}

fun FixturesViewModel.observeAdsRemoved() {
    viewModelScope.launch {
        isAdsRemoved.collectLatest { removed ->
            val current = _uiState.value
            if (current is ScoreState.Success) {
                val nonAds = current.matches.filter { it !is HighlightUiItem.BannerAd }
                _uiState.value = current.copy(
                    matches = buildFixtureListWithAds(nonAds, removed),
                    isAdsRemoved = removed,
                )
            }
        }
    }
}

fun FixturesViewModel.startLiveSyncTicker() {
    viewModelScope.launch {
        while (isActive) {
            delay(30_000L)
            val isToday = selectedDate.value == availableDates.firstOrNull { it.isToday }?.date
            if (isToday || isLiveOnlyFilterActive.value) getMatches(silent = true)
        }
    }
}
