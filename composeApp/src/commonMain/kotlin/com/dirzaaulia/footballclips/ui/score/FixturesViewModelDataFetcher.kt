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
    if (!silent) {
        _uiState.value = ScoreState.Loading
    }
    matchesJob?.cancel()
    matchesJob = viewModelScope.launch {
        try {
            val currSeason = season
            val isArchiveSeason = currSeason != 2026
            val selectedDateStr = selectedDate.value
            val statusFilter = selectedStatusFilter.value
            val isLiveOnly = isLiveOnlyFilterActive.value || statusFilter == MatchStatusFilter.LIVE
            val (startDate, endDate) = if (!isArchiveSeason && selectedDateStr != null && !isLiveOnly) {
                try {
                    val date = LocalDate.parse(selectedDateStr)
                    date.plus(-1, DateTimeUnit.DAY).toString() to date.plus(1, DateTimeUnit.DAY).toString()
                } catch (_: Throwable) {
                    null to null
                }
            } else null to null

            val isToday = selectedDateStr == availableDates.firstOrNull { it.isToday }?.date
            val result = if (isLiveOnly && !isArchiveSeason) {
                oracleVmRepository.getLiveMatches()
            } else {
                oracleVmRepository.getMatches(
                    competitionId = selectedCompetitionId.value,
                    excludeStatus = null,
                    startDate = startDate,
                    endDate = endDate,
                    ascending = !isArchiveSeason,
                    limit = if (isArchiveSeason) 50 else 60,
                    season = currSeason,
                )
            }

            when (result) {
                is NetworkResult.Success -> {
                    val selDate = selectedDate.value
                    val favIds = favoriteClubs.value
                    val isMyClubsOnly = isMyClubsFilterActive.value
                    val clubs = supportedClubs.value

                    val baseMatches = result.data.map {
                        it.toMatch(oracleVmRepository.getCompetitionEmblem(it.competitionId))
                    }
                    val liveMatchesList = if (!isArchiveSeason && !isLiveOnly && (isToday || selDate == null)) {
                        val liveRes = oracleVmRepository.getLiveMatches()
                        if (liveRes is NetworkResult.Success) {
                            liveRes.data.map { it.toMatch(oracleVmRepository.getCompetitionEmblem(it.competitionId)) }
                        } else emptyList()
                    } else emptyList()

                    val liveMap = liveMatchesList.associateBy { it.id }
                    val merged = if (liveMap.isNotEmpty()) {
                        baseMatches.filter { it.id !in liveMap } + liveMatchesList
                    } else baseMatches

                    val selComp = selectedCompetitionId.value?.takeIf { it.isNotBlank() }
                    val filteredMatches = merged.filter { match ->
                        if (selComp != null && !match.competitionId.equals(selComp, ignoreCase = true)) {
                            return@filter false
                        }
                        if (!isArchiveSeason) {
                            if (isLiveOnly) {
                                if (!match.isLive) return@filter false
                            } else {
                                val isSelectedDate = match.dateOnlyISO == selDate
                                val isLiveNow = match.isLive
                                when (statusFilter) {
                                    MatchStatusFilter.FINISHED -> if (!match.isFinished || !isSelectedDate) return@filter false
                                    MatchStatusFilter.UPCOMING -> if (!match.isScheduled || !isSelectedDate) return@filter false
                                    MatchStatusFilter.LIVE -> if (!match.isLive) return@filter false
                                    MatchStatusFilter.ALL -> if (!isSelectedDate && !isLiveNow) return@filter false
                                }
                            }
                        }
                        if (isMyClubsOnly) match.isMatchForFavoriteClubs(favIds, clubs) else true
                    }

                    val matches = deduplicateMatches(filteredMatches)
                        .sortedWith(
                            compareByDescending<Match> { it.isLive }
                                .thenByDescending { it.isMatchForFavoriteClubs(favIds, clubs) }
                                .thenBy { it.utcDate },
                        )
                        .map { HighlightUiItem.OracleMatch(it) }

                    val adsRemoved = isAdsRemoved.value
                    _uiState.value = ScoreState.Success(
                        matches = buildFixtureListWithAds(matches, adsRemoved),
                        isAdsRemoved = adsRemoved,
                    )
                }
                is NetworkResult.Error -> _uiState.value = ScoreState.Error("Error: ${result.code} - ${result.message}")
                is NetworkResult.Exception -> _uiState.value = ScoreState.Error("Exception: ${result.e.message}")
            }
        } catch (t: Throwable) {
            _uiState.value = ScoreState.Error("Critical Error: ${t.message}")
        }
    }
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
