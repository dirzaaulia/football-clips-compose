package com.dirzaaulia.footballclips.ui.home

import androidx.lifecycle.viewModelScope
import com.dirzaaulia.footballclips.data.model.HighlightUiItem
import com.dirzaaulia.footballclips.data.model.NetworkResult
import com.dirzaaulia.footballclips.data.model.remote.BigLeague
import com.dirzaaulia.footballclips.data.model.uniqueId
import com.dirzaaulia.footballclips.data.repository.OracleVmRepository
import com.dirzaaulia.footballclips.domain.model.Match
import com.dirzaaulia.footballclips.domain.model.isWatchableIn
import com.dirzaaulia.footballclips.domain.model.toMatch
import kotlinx.collections.immutable.ImmutableList
import kotlinx.collections.immutable.toImmutableList
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.launch

private const val MAX_HIDDEN_PAGES = 3

internal suspend fun fetchOracleMatches(
    oracleVmRepository: OracleVmRepository,
    competitionId: String?,
    competitionIds: List<String>? = null,
    limit: Int,
    offset: Int,
    season: Int? = null,
    query: String? = null,
): NetworkResult<Pair<List<Match>, Boolean>> {
    return when (
        val res = oracleVmRepository.getMatches(
            competitionId = competitionId,
            competitionIds = competitionIds,
            hasHighlight = true,
            ascending = false,
            limit = limit,
            offset = offset,
            season = season,
            query = query,
        )
    ) {
        is NetworkResult.Success -> {
            val newM = res.data.map { it.toMatch(oracleVmRepository.getCompetitionEmblem(it.competitionId)) }
            NetworkResult.Success(Pair(newM, newM.size >= limit))
        }
        is NetworkResult.Error -> NetworkResult.Error(res.code, res.message)
        is NetworkResult.Exception -> NetworkResult.Exception(res.e)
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
        val fetched = h.data
            .map { it.toMatch(oracleVmRepository.getCompetitionEmblem(it.competitionId)) }
            .filter { it.isWatchableIn() }
            .map { HighlightUiItem.OracleMatch(it) }
            .filter { it.uniqueId != currentItemUniqueId }
        _relatedHighlights.value = (_relatedHighlights.value + fetched).distinctBy { it.uniqueId }.take(20)
    }
}

internal suspend fun HomeViewModel.getOracleHighlights(
    isRefresh: Boolean = true,
    season: Int = selectedSeason.value,
    emptyPagesLeft: Int = MAX_HIDDEN_PAGES,
) {
    if (!isRefresh && !hasMoreOracle) return
    if (oracleVmRepository.competitions.value.isEmpty()) oracleVmRepository.refreshCompetitions()
    val requestOffset = if (isRefresh) 0 else oracleOffset
    val fetchResult = fetchOracleMatches(
        oracleVmRepository = oracleVmRepository,
        competitionId = _selectedCompetitionId.value,
        competitionIds = _selectedCompetitionIds.value.takeIf { it.isNotEmpty() },
        limit = oracleLimit,
        offset = requestOffset,
        season = season,
        query = searchQuery,
    )
    when (fetchResult) {
        is NetworkResult.Success -> {
            val (matches, hasMore) = fetchResult.data
            applyOracleHighlightsSuccess(isRefresh, requestOffset, matches, hasMore)
            // A page hidden entirely by region locks must not leave the list empty or stuck.
            if (emptyPagesLeft > 0 && hasMoreOracle && matches.none { it.isWatchableIn() }) {
                getOracleHighlights(isRefresh = false, season = season, emptyPagesLeft = emptyPagesLeft - 1)
            }
        }
        is NetworkResult.Error -> {
            if (!isRefresh) hasMoreOracle = false
            handleNetworkError(isRefresh = isRefresh, message = fetchResult.message)
        }
        is NetworkResult.Exception -> {
            if (!isRefresh) hasMoreOracle = false
            handleNetworkError(isRefresh = isRefresh, message = fetchResult.e.message ?: "Network error loading highlights")
        }
    }
}

private fun HomeViewModel.applyOracleHighlightsSuccess(
    isRefresh: Boolean,
    requestOffset: Int,
    newMatches: List<Match>,
    hasMore: Boolean,
) {
    if (isRefresh) {
        oracleMatches.clear()
        oracleOffset = 0
    }
    val exIds = oracleMatches.map { it.id }.toSet()
    val exVideos = oracleMatches.mapNotNull { it.highlightVideoId }.toSet()
    val deduplicated = newMatches.filter {
        it.id !in exIds && (it.highlightVideoId == null || it.highlightVideoId !in exVideos)
    }
    oracleMatches.addAll(deduplicated)
    hasMoreOracle = hasMore && newMatches.isNotEmpty()
    oracleOffset = requestOffset + oracleLimit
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
        preferenceManager.selectedSeason
            .distinctUntilChanged()
            .collectLatest { season -> refreshData(season) }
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
