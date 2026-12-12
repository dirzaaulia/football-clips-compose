package com.dirzaaulia.footballclips.ui.score

import com.dirzaaulia.footballclips.data.model.remote.SupportedClub
import com.dirzaaulia.footballclips.data.model.remote.isMatchForFavoriteClubs
import com.dirzaaulia.footballclips.domain.model.Match
import kotlinx.datetime.DateTimeUnit
import kotlinx.datetime.LocalDate
import kotlinx.datetime.plus

internal val INTL_COMPETITION_CODES = setOf(
    "INTL", "UNL", "WCQ_CONMEBOL", "WCQ_AFC", "WCQ_UEFA", "CNL", "WCQ_CONCACAF", "WCQ_CAF", "FRI",
)

internal fun resolveDateRange(
    isArchiveSeason: Boolean,
    selectedDateStr: String?,
    isLiveOnly: Boolean,
): Pair<String?, String?> {
    if (isArchiveSeason || selectedDateStr == null || isLiveOnly) return null to null
    return try {
        val date = LocalDate.parse(selectedDateStr)
        date.plus(-1, DateTimeUnit.DAY).toString() to date.plus(1, DateTimeUnit.DAY).toString()
    } catch (_: Throwable) {
        null to null
    }
}

internal fun filterAndSortMatches(
    merged: List<Match>,
    selectedComp: String?,
    isArchiveSeason: Boolean,
    isLiveOnly: Boolean,
    selDate: String?,
    statusFilter: MatchStatusFilter,
    isMyClubsOnly: Boolean,
    favIds: Set<String>,
    clubs: List<SupportedClub>,
): List<Match> = merged.filter { match ->
    matchesCompetitionFilter(match, selectedComp) &&
        matchesStatusAndDateFilter(match, isArchiveSeason, isLiveOnly, selDate, statusFilter) &&
        (!isMyClubsOnly || match.isMatchForFavoriteClubs(favIds, clubs))
}.let { deduplicateMatches(it) }.sortedWith(
    compareByDescending<Match> { it.isLive }
        .thenByDescending { it.isMatchForFavoriteClubs(favIds, clubs) }
        .thenBy { it.utcDate },
)

private fun matchesCompetitionFilter(match: Match, selectedComp: String?): Boolean {
    if (selectedComp == null) return true
    return if (selectedComp.equals("INTL", ignoreCase = true)) {
        match.competitionId.uppercase() in INTL_COMPETITION_CODES
    } else {
        match.competitionId.equals(selectedComp, ignoreCase = true)
    }
}

private fun matchesStatusAndDateFilter(
    match: Match,
    isArchiveSeason: Boolean,
    isLiveOnly: Boolean,
    selDate: String?,
    statusFilter: MatchStatusFilter,
): Boolean {
    if (isArchiveSeason) return true
    if (isLiveOnly) return match.isLive
    val isSelectedDate = match.dateOnlyISO == selDate
    return when (statusFilter) {
        MatchStatusFilter.FINISHED -> match.isFinished && isSelectedDate
        MatchStatusFilter.UPCOMING -> match.isScheduled && isSelectedDate
        MatchStatusFilter.LIVE -> match.isLive
        MatchStatusFilter.ALL -> isSelectedDate || match.isLive
    }
}
