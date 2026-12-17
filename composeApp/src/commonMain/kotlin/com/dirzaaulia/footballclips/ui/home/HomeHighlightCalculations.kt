package com.dirzaaulia.footballclips.ui.home

import com.dirzaaulia.footballclips.data.model.HighlightUiItem
import com.dirzaaulia.footballclips.data.model.uniqueId
import com.dirzaaulia.footballclips.domain.model.Match
import com.dirzaaulia.footballclips.domain.model.currentUserCountry
import com.dirzaaulia.footballclips.domain.model.isWatchableIn
import com.dirzaaulia.footballclips.util.normalizeLeagueName

internal fun findVideoById(
    oracleMatches: List<Match>,
    itemId: String,
): HighlightUiItem? {
    val match = oracleMatches.firstOrNull { it.id.toString() == itemId }
    return match?.let { HighlightUiItem.OracleMatch(it) }
}

internal fun calculateRelatedHighlights(
    item: HighlightUiItem,
    oracleMatches: List<Match>,
): Pair<List<HighlightUiItem>, String?> {
    val selectedItemUniqueId = item.uniqueId
    val oracleItem = item as? HighlightUiItem.OracleMatch
    val competitionName = oracleItem?.match?.competitionName
    val competitionId = oracleItem?.match?.competitionId

    val related = oracleMatches
        .filter { it.isWatchableIn() }
        .filter { match ->
            "match-${match.id}" != selectedItemUniqueId && (
                competitionId == null ||
                    match.competitionId == competitionId ||
                    match.competitionName == competitionName
            )
        }
        .map { HighlightUiItem.OracleMatch(it) }
        .distinctBy { it.uniqueId }
        .take(10)

    return Pair(related, competitionId)
}

internal fun filterHighlights(
    oracleMatches: List<Match>,
    selectedLeagues: Set<String>,
    searchQuery: String,
): List<HighlightUiItem> {
    val queryLower = searchQuery.trim().lowercase()
    val userCountry = currentUserCountry()
    return oracleMatches
        .filter { it.isWatchableIn(userCountry) }
        .filter { match ->
            val matchNorm = match.competitionName.normalizeLeagueName()
            val matchesLeague = selectedLeagues.isEmpty() ||
                match.competitionName in selectedLeagues ||
                selectedLeagues.any { it.normalizeLeagueName().equals(matchNorm, ignoreCase = true) }
            val matchesQuery = queryLower.isEmpty() ||
                match.homeTeamName.lowercase().contains(queryLower) ||
                match.awayTeamName.lowercase().contains(queryLower) ||
                match.competitionName.lowercase().contains(queryLower)
            matchesLeague && matchesQuery
        }
        .map { HighlightUiItem.OracleMatch(it) }
}
