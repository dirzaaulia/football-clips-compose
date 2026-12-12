package com.dirzaaulia.footballclips.ui.home

import androidx.lifecycle.viewModelScope
import com.dirzaaulia.footballclips.data.model.HighlightUiItem
import com.dirzaaulia.footballclips.data.model.uniqueId
import com.dirzaaulia.footballclips.domain.model.toMatch
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

fun HomeViewModel.refreshData(season: Int = selectedSeason.value) {
    refreshJob?.cancel()
    refreshJob = viewModelScope.launch {
        _uiState.value = HomeState.Loading
        getOracleHighlights(isRefresh = true, season = season)
        updateUiState()
    }
}

fun HomeViewModel.selectLeague(leagueId: Int?, competitionId: String?) {
    _selectedLeagueId.value = leagueId
    _selectedCompetitionId.value = competitionId
    _selectedCompetitionIds.value = emptyList()
    selectedLeagues.clear()
    searchQuery = ""
    val compName = oracleVmRepository.competitions.value.find { it.leagueId == leagueId }?.name ?: competitionId ?: "All"
    appAnalytics.trackCompetitionFilter(competitionId = competitionId ?: "all", competitionName = compName)
    refreshData()
}

fun HomeViewModel.selectCompetitionByName(compName: String) {
    val comp = oracleVmRepository.competitions.value.find {
        it.name.equals(compName, ignoreCase = true) || it.shortName.equals(compName, ignoreCase = true)
    }
    if (comp != null) {
        selectLeague(comp.leagueId, comp.competitionId)
    } else {
        selectedLeagues.clear()
        selectedLeagues.add(compName)
        updateUiState()
    }
}

fun HomeViewModel.selectVideoById(itemId: String) {
    val cached = findVideoById(oracleMatches, itemId)
    if (cached != null) {
        selectVideo(cached)
    } else {
        val matchId = itemId.toLongOrNull() ?: return
        viewModelScope.launch {
            when (val res = oracleVmRepository.getMatch(matchId)) {
                is com.dirzaaulia.footballclips.data.model.NetworkResult.Success -> {
                    val emblem = oracleVmRepository.getCompetitionEmblem(res.data.competitionId)
                    selectVideo(com.dirzaaulia.footballclips.data.model.HighlightUiItem.OracleMatch(res.data.toMatch(emblem)))
                }
                else -> {}
            }
        }
    }
}

fun HomeViewModel.selectVideo(item: HighlightUiItem?) {
    _selectedItem.value = item
    _relatedFixturesFinished.value = emptyList()
    _relatedFixturesUpcoming.value = emptyList()
    if (item == null) {
        _relatedHighlights.value = emptyList()
        return
    }
    val (h, a) = when (item) {
        is HighlightUiItem.OracleMatch -> item.match.homeTeamName to item.match.awayTeamName
        is HighlightUiItem.BannerAd -> "Ad" to "Banner"
    }
    if (item !is HighlightUiItem.BannerAd) {
        appAnalytics.trackMatchView(item.uniqueId, h, a)
        appAnalytics.trackMatchClick(item.uniqueId, "$h vs $a")
        val vid = when (item) {
            is HighlightUiItem.OracleMatch -> item.match.highlightVideoId
            is HighlightUiItem.BannerAd -> null
        }
        if (!vid.isNullOrBlank()) {
            appAnalytics.trackVideoPlay(videoId = vid, matchTitle = "$h vs $a")
        }
    }
    val (related, compId) = calculateRelatedHighlights(item, oracleMatches)
    _relatedHighlights.value = related
    viewModelScope.launch {
        fetchRelatedHighlights(compId, item.uniqueId)
        if (compId != null) {
            fetchLeagueFixtures(compId)
        }
    }
}

fun HomeViewModel.loadMore() {
    if (isFetching || (_uiState.value as? HomeState.Success)?.loadMoreError != null) return
    viewModelScope.launch {
        isFetching = true
        try {
            if (hasMoreOracle) {
                val cs = _uiState.value
                if (cs is HomeState.Success) _uiState.value = cs.copy(isLoadingMore = true, loadMoreError = null)
                getOracleHighlights(false)
                updateUiState()
            }
        } catch (e: Exception) {
            val cs = _uiState.value
            if (cs is HomeState.Success) {
                _uiState.value = cs.copy(isLoadingMore = false, loadMoreError = "Network error. Please try again.")
            }
        } finally {
            isFetching = false
        }
    }
}

fun HomeViewModel.retryLoadMore() {
    val cs = _uiState.value
    if (cs is HomeState.Success) {
        _uiState.value = cs.copy(loadMoreError = null)
        loadMore()
    }
}

fun HomeViewModel.toggleLeague(league: String) {
    if (league in selectedLeagues) selectedLeagues.remove(league) else selectedLeagues.add(league)
    updateUiState()
}

fun HomeViewModel.onSearchQueryChanged(query: String) {
    searchQuery = query
    updateUiState()
}

fun HomeViewModel.resetFilters() {
    selectedLeagues.clear()
    searchQuery = ""
    _selectedLeagueId.value = null
    _selectedCompetitionId.value = null
    _selectedCompetitionIds.value = emptyList()
    refreshData()
}

fun HomeViewModel.applyDraftFilters(query: String, leagues: Set<String>) {
    searchQuery = query.trim()
    selectedLeagues.clear()
    selectedLeagues.addAll(leagues)
    val allComps = oracleVmRepository.competitions.value
    val matchedComps = leagues.mapNotNull { targetName ->
        allComps.firstOrNull {
            it.name.equals(targetName, ignoreCase = true) ||
                it.shortName?.equals(targetName, ignoreCase = true) == true ||
                it.competitionId.equals(targetName, ignoreCase = true)
        }
    }
    val hasIntl = leagues.any { it.equals("Int'l", ignoreCase = true) || it.equals("INTL", ignoreCase = true) }
    val matchedIds = (matchedComps.map { it.competitionId } + if (hasIntl) listOf("INTL") else emptyList()).distinct()

    if (leagues.size == 1 && matchedComps.size == 1) {
        val single = matchedComps.first()
        _selectedLeagueId.value = single.leagueId
        _selectedCompetitionId.value = single.competitionId
        _selectedCompetitionIds.value = emptyList()
        appAnalytics.trackCompetitionFilter(competitionId = single.competitionId, competitionName = single.name)
    } else if (matchedIds.isNotEmpty()) {
        _selectedLeagueId.value = null
        _selectedCompetitionId.value = null
        _selectedCompetitionIds.value = matchedIds
    } else {
        _selectedLeagueId.value = null
        _selectedCompetitionId.value = null
        _selectedCompetitionIds.value = emptyList()
    }
    refreshData()
    triggerScrollToTop()
}

fun HomeViewModel.removeSelectedLeague(leagueName: String) {
    val updated = selectedLeagues.toMutableSet().apply { remove(leagueName) }
    applyDraftFilters(searchQuery, updated)
}

fun HomeViewModel.clearSearchQuery() {
    applyDraftFilters("", selectedLeagues.toSet())
}

fun HomeViewModel.applyFilters() {
    applyDraftFilters(searchQuery, selectedLeagues.toSet())
}

fun HomeViewModel.showInterstitial(onDismiss: () -> Unit) =
    if (isAdsRemoved.value) onDismiss() else adMobManager.showInterstitial(onDismiss)

fun HomeViewModel.openAdInspector() = adMobManager.openAdInspector()

fun HomeViewModel.setPendingInterstitial(p: Boolean) { _isPendingInterstitial.value = p }

fun HomeViewModel.consumePendingInterstitial() {
    if (_isPendingInterstitial.value) {
        _isPendingInterstitial.value = false
        showInterstitial {}
    }
}

fun HomeViewModel.fetchLiveMatches() {
    viewModelScope.launch {
        when (val res = oracleVmRepository.getLiveMatches()) {
            is com.dirzaaulia.footballclips.data.model.NetworkResult.Success -> {
                val newMatches = res.data.map {
                    it.toMatch(oracleVmRepository.getCompetitionEmblem(it.competitionId))
                }
                val prevIds = _liveMatches.value.map { it.id }.toSet()
                val newIds = newMatches.map { it.id }.toSet()
                if (prevIds.any { it !in newIds }) {
                    oracleVmRepository.invalidateMatchesCache()
                }
                _liveMatches.value = newMatches
            }
            else -> {}
        }
    }
}

fun HomeViewModel.startLiveTicker() {
    viewModelScope.launch {
        while (isActive) {
            delay(30_000L)
            fetchLiveMatches()
        }
    }
}
