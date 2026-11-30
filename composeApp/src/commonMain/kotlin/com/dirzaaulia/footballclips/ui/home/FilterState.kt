package com.dirzaaulia.footballclips.ui.home

import com.dirzaaulia.footballclips.data.model.remote.BigLeague
import com.dirzaaulia.footballclips.domain.model.Match

data class FilterState(
    val searchQuery: String = "",
    val selectedLeagues: Set<String> = emptySet(),
    val availableLeagues: List<LeagueFilterItem> = emptyList(),
    val totalMatchesLoaded: Int = 0,
)

data class LeagueFilterItem(
    val name: String,
    val count: Int,
    val logo: String = "",
)

fun calculateFilterOptions(
    databaseMatches: List<Match>,
    competitions: List<BigLeague> = emptyList(),
    currentQuery: String,
    selectedLeagues: Set<String>,
): FilterState {
    val matchGroups = databaseMatches.groupBy { it.competitionName }
    val seenNames = mutableSetOf<String>()
    val supportedItems = competitions
        .filter { it.name.isNotBlank() && seenNames.add(it.name.lowercase()) }
        .map { comp ->
            val loadedMatches = matchGroups[comp.name].orEmpty()
            LeagueFilterItem(
                name = comp.name,
                count = loadedMatches.size,
                logo = comp.emblemUrl ?: loadedMatches.firstOrNull()?.leagueEmblemUrl.orEmpty(),
            )
        }
    val extraItems = matchGroups
        .filter { (name, _) -> name.isNotBlank() && seenNames.add(name.lowercase()) }
        .map { (name, matches) ->
            LeagueFilterItem(
                name = name,
                count = matches.size,
                logo = matches.firstOrNull()?.leagueEmblemUrl.orEmpty(),
            )
        }
    val leagueItems = (supportedItems + extraItems)
        .sortedWith(compareByDescending<LeagueFilterItem> { it.count > 0 }.thenByDescending { it.count })

    return FilterState(
        searchQuery = currentQuery,
        selectedLeagues = selectedLeagues,
        availableLeagues = leagueItems,
        totalMatchesLoaded = databaseMatches.size,
    )
}
