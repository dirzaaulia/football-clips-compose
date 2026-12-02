package com.dirzaaulia.footballclips.ui.home

import androidx.lifecycle.viewModelScope
import com.dirzaaulia.footballclips.data.model.HighlightUiItem
import com.dirzaaulia.footballclips.data.model.NetworkResult
import com.dirzaaulia.footballclips.data.model.remote.BigLeague
import com.dirzaaulia.footballclips.data.model.remote.MatchDto
import com.dirzaaulia.footballclips.data.model.uniqueId
import com.dirzaaulia.footballclips.data.repository.OracleVmRepository
import com.dirzaaulia.footballclips.domain.model.Match
import com.dirzaaulia.footballclips.domain.model.toMatch
import kotlinx.collections.immutable.ImmutableList
import kotlinx.collections.immutable.toImmutableList
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

internal suspend fun fetchOracleMatches(
    oracleVmRepository: OracleVmRepository,
    competitionId: String?,
    limit: Int,
    offset: Int,
    season: Int? = null,
    query: String? = null,
): NetworkResult<Pair<List<Match>, Boolean>> {
    var attempt = 0
    var lastFailure: NetworkResult<List<MatchDto>>? = null
    while (attempt < 3) {
        attempt++
        val res = oracleVmRepository.getMatches(
            competitionId = competitionId,
            hasHighlight = true,
            ascending = false,
            limit = limit,
            offset = offset,
            season = season,
            query = query,
        )
        if (res is NetworkResult.Success) {
            val newM = res.data.map { it.toMatch(oracleVmRepository.getCompetitionEmblem(it.competitionId)) }
            return NetworkResult.Success(Pair(newM, newM.size >= limit))
        }
        lastFailure = res
        if (attempt < 3) delay(500L * attempt)
    }
    return when (val err = lastFailure) {
        is NetworkResult.Error -> NetworkResult.Error(err.code, err.message)
        is NetworkResult.Exception -> NetworkResult.Exception(err.e)
        is NetworkResult.Success<*>, null -> NetworkResult.Error(500, "Failed to load matches from server")
    }
}

internal suspend fun HomeViewModel.fetchLeagueFixtures(compId: String) {
    val f = oracleVmRepository.getMatches(
        competitionId = compId,
        status = "FINISHED",
        ascending = false,
        limit = 20,
        season = selectedSeason.value,
    )
    if (f is NetworkResult.Success) {
        _relatedFixturesFinished.value = f.data.map {
            HighlightUiItem.OracleMatch(it.toMatch(oracleVmRepository.getCompetitionEmblem(it.competitionId)))
        }
    }
    val u = oracleVmRepository.getMatches(
        competitionId = compId,
        excludeStatus = "FINISHED",
        ascending = true,
        limit = 20,
        season = selectedSeason.value,
    )
    if (u is NetworkResult.Success) {
        _relatedFixturesUpcoming.value = u.data.map {
            it.toMatch(oracleVmRepository.getCompetitionEmblem(it.competitionId))
        }.filter { it.isScheduled }.map { HighlightUiItem.OracleMatch(it) }
    }
}

internal suspend fun HomeViewModel.fetchRelatedHighlights(compId: String?, currentItemUniqueId: String) {
    val h = oracleVmRepository.getMatches(
        competitionId = compId,
        hasHighlight = true,
        ascending = false,
        limit = 20,
        season = selectedSeason.value,
    )
    if (h is NetworkResult.Success) {
        val fetched = h.data.map {
            HighlightUiItem.OracleMatch(it.toMatch(oracleVmRepository.getCompetitionEmblem(it.competitionId)))
        }.filter { it.uniqueId != currentItemUniqueId }
        _relatedHighlights.value = (_relatedHighlights.value + fetched).distinctBy { it.uniqueId }.take(20)
    }
}

internal suspend fun HomeViewModel.getOracleHighlights(isRefresh: Boolean = true) {
    if (isRefresh) {
        oracleOffset = 0
        oracleMatches.clear()
        hasMoreOracle = true
    }
    if (!hasMoreOracle) return

    if (oracleVmRepository.competitions.value.isEmpty()) {
        oracleVmRepository.refreshCompetitions()
    }

    when (
        val fetchResult = fetchOracleMatches(
            oracleVmRepository = oracleVmRepository,
            competitionId = _selectedCompetitionId.value,
            limit = oracleLimit,
            offset = oracleOffset,
            season = selectedSeason.value,
            query = searchQuery,
        )
    ) {
        is NetworkResult.Success -> {
            val (newM, hasMore) = fetchResult.data
            val exIds = oracleMatches.map { it.id }.toSet()
            val exVideos = oracleMatches.mapNotNull { it.highlightVideoId }.toSet()
            val deduplicated = newM.filter {
                it.id !in exIds && (it.highlightVideoId == null || it.highlightVideoId !in exVideos)
            }
            oracleMatches.addAll(deduplicated)
            hasMoreOracle = hasMore && newM.isNotEmpty()
            oracleOffset += oracleLimit
        }
        is NetworkResult.Error -> {
            hasMoreOracle = false
            handleNetworkError(isRefresh = isRefresh, message = fetchResult.message)
        }
        is NetworkResult.Exception -> {
            hasMoreOracle = false
            handleNetworkError(
                isRefresh = isRefresh,
                message = fetchResult.e.message ?: "Network error loading highlights",
            )
        }
    }
}

internal fun HomeViewModel.handleNetworkError(isRefresh: Boolean, message: String) {
    val cs = _uiState.value
    if (isRefresh && oracleMatches.isEmpty()) {
        _uiState.value = HomeState.Error(message)
    } else if (cs is HomeState.Success) {
        _uiState.value = cs.copy(isLoadingMore = false, loadMoreError = message)
    }
}

internal fun buildHomeUiItems(
    oracleMatches: List<Match>,
    searchQuery: String,
    selectedLeagues: Set<String>,
): Pair<List<HighlightUiItem>, Int> {
    val filteredItems = filterHighlights(
        oracleMatches = oracleMatches,
        selectedLeagues = selectedLeagues,
        searchQuery = searchQuery,
    )
    return Pair(filteredItems, filteredItems.size)
}

internal fun HomeViewModel.initializeHomeFeed() {
    observeBillingErrors()
    observeAdsRemoved()
    observeProfileForBilling()
    viewModelScope.launch {
        oracleVmRepository.refreshCompetitions()
        oracleVmRepository.refreshClubs()
        fetchLiveMatches()
    }
    startLiveTicker()
    viewModelScope.launch {
        preferenceManager.selectedSeason.collect { refreshData() }
    }
}

internal fun buildListWithAds(
    items: List<HighlightUiItem>,
    isAdsRemoved: Boolean,
): ImmutableList<HighlightUiItem> {
    if (items.isEmpty() || isAdsRemoved) return items.toImmutableList()
    val result = mutableListOf<HighlightUiItem>()
    for (i in items.indices) {
        result.add(items[i])
        if ((i + 1) % 5 == 0 && i < items.size - 1) {
            result.add(HighlightUiItem.BannerAd("home-ad-${i / 5}"))
        }
    }
    return result.toImmutableList()
}

internal fun extractAllFilters(
    oracleMatches: List<Match>,
    competitions: List<BigLeague>,
    searchQuery: String,
    selectedLeagues: Set<String>,
    totalMatchesLoaded: Int,
): FilterState = calculateFilterOptions(
    databaseMatches = oracleMatches,
    competitions = competitions,
    currentQuery = searchQuery,
    selectedLeagues = selectedLeagues,
).copy(totalMatchesLoaded = totalMatchesLoaded)
