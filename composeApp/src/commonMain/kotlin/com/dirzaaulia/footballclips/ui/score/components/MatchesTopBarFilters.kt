package com.dirzaaulia.footballclips.ui.score.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dirzaaulia.footballclips.data.model.remote.BigLeague
import com.dirzaaulia.footballclips.ui.adaptive.LocalWindowSizeProfile
import com.dirzaaulia.footballclips.ui.components.filter.LeagueDropdownSelector
import com.dirzaaulia.footballclips.ui.components.filter.SeasonDropdownSelector
import com.dirzaaulia.footballclips.ui.score.ArchiveSeasonIndicator
import com.dirzaaulia.footballclips.ui.score.CompactDateNavigator
import com.dirzaaulia.footballclips.ui.score.DateOption
import com.dirzaaulia.footballclips.ui.score.MatchStatusFilter

@Composable
internal fun MatchesTopBarFilters(
    isWeb: Boolean,
    isFiltersExpanded: Boolean,
    horizontalPadding: Dp,
    dates: List<DateOption>,
    selectedDate: String?,
    onDateSelected: (String?) -> Unit,
    isMyClubsActive: Boolean,
    favoriteClubsCount: Int,
    onOpenMyClubsSheet: () -> Unit,
    onToggleMyClubs: () -> Unit,
    isLiveOnlyActive: Boolean = false,
    onToggleLiveOnly: () -> Unit = {},
    liveMatchCount: Int = 0,
    selectedCompetitionId: String?,
    onLeagueSelected: (Int?, String?) -> Unit,
    dynamicCompetitions: List<BigLeague>? = null,
    selectedSeason: Int = 2026,
    onSeasonSelected: (Int) -> Unit = {},
    selectedStatusFilter: MatchStatusFilter = MatchStatusFilter.ALL,
    onStatusFilterSelected: (MatchStatusFilter) -> Unit = {},
) {
    AnimatedVisibility(
        visible = isFiltersExpanded,
        enter = fadeIn() + expandVertically(),
        exit = fadeOut() + shrinkVertically(),
    ) {
        if (isWeb) {
            MatchesTopBarWebFilters(
                horizontalPadding = horizontalPadding,
                dates = dates,
                selectedDate = selectedDate,
                onDateSelected = onDateSelected,
                isMyClubsActive = isMyClubsActive,
                favoriteClubsCount = favoriteClubsCount,
                onOpenMyClubsSheet = onOpenMyClubsSheet,
                onToggleMyClubs = onToggleMyClubs,
                isLiveOnlyActive = isLiveOnlyActive,
                onToggleLiveOnly = onToggleLiveOnly,
                liveMatchCount = liveMatchCount,
                selectedCompetitionId = selectedCompetitionId,
                onLeagueSelected = onLeagueSelected,
                dynamicCompetitions = dynamicCompetitions,
                selectedSeason = selectedSeason,
                selectedStatusFilter = selectedStatusFilter,
                onStatusFilterSelected = onStatusFilterSelected,
            )
        } else {
            MatchesMobileFilterColumn(
                horizontalPadding = horizontalPadding,
                dates = dates,
                selectedDate = selectedDate,
                onDateSelected = onDateSelected,
                isMyClubsActive = isMyClubsActive,
                onToggleMyClubs = onToggleMyClubs,
                isLiveOnlyActive = isLiveOnlyActive,
                onToggleLiveOnly = onToggleLiveOnly,
                liveMatchCount = liveMatchCount,
                selectedCompetitionId = selectedCompetitionId,
                onLeagueSelected = onLeagueSelected,
                dynamicCompetitions = dynamicCompetitions,
                selectedSeason = selectedSeason,
                onSeasonSelected = onSeasonSelected,
                selectedStatusFilter = selectedStatusFilter,
                onStatusFilterSelected = onStatusFilterSelected,
            )
        }
    }
}

@Composable
private fun MatchesMobileFilterColumn(
    horizontalPadding: Dp,
    dates: List<DateOption>,
    selectedDate: String?,
    onDateSelected: (String?) -> Unit,
    isMyClubsActive: Boolean,
    onToggleMyClubs: () -> Unit,
    isLiveOnlyActive: Boolean,
    onToggleLiveOnly: () -> Unit,
    liveMatchCount: Int,
    selectedCompetitionId: String?,
    onLeagueSelected: (Int?, String?) -> Unit,
    dynamicCompetitions: List<BigLeague>?,
    selectedSeason: Int,
    onSeasonSelected: (Int) -> Unit,
    selectedStatusFilter: MatchStatusFilter,
    onStatusFilterSelected: (MatchStatusFilter) -> Unit,
) {
    val stackForFont = LocalDensity.current.fontScale >= 1.5f
    val stackLeagueRow = stackForFont || LocalWindowSizeProfile.current.widthDp < 340.dp

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = horizontalPadding, vertical = 4.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        MatchesDateAndLiveSection(
            stacked = stackForFont,
            dates = dates,
            selectedDate = selectedDate,
            onDateSelected = onDateSelected,
            selectedSeason = selectedSeason,
            onSeasonSelected = onSeasonSelected,
            isLiveOnlyActive = isLiveOnlyActive,
            liveMatchCount = liveMatchCount,
            onToggleLiveOnly = onToggleLiveOnly,
        )
        MatchesLeagueAndStatusSection(
            stacked = stackLeagueRow,
            isMyClubsActive = isMyClubsActive,
            onToggleMyClubs = onToggleMyClubs,
            selectedCompetitionId = selectedCompetitionId,
            dynamicCompetitions = dynamicCompetitions,
            onLeagueSelected = onLeagueSelected,
            selectedStatusFilter = selectedStatusFilter,
            isLiveOnlyActive = isLiveOnlyActive,
            onStatusFilterSelected = onStatusFilterSelected,
        )
    }
}

@Composable
private fun MatchesDateAndLiveSection(
    stacked: Boolean,
    dates: List<DateOption>,
    selectedDate: String?,
    onDateSelected: (String?) -> Unit,
    selectedSeason: Int,
    onSeasonSelected: (Int) -> Unit,
    isLiveOnlyActive: Boolean,
    liveMatchCount: Int,
    onToggleLiveOnly: () -> Unit,
) {
    val dateModifier = if (stacked) Modifier.fillMaxWidth() else Modifier
    val dateBlock: @Composable () -> Unit = {
        if (selectedSeason == 2026) {
            CompactDateNavigator(dates = dates, selectedDate = selectedDate, onDateSelected = onDateSelected, modifier = dateModifier)
        } else {
            ArchiveSeasonIndicator(season = selectedSeason, modifier = dateModifier)
        }
    }
    if (stacked) {
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            dateBlock()
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                SeasonDropdownSelector(
                    selectedSeason = selectedSeason,
                    onSeasonSelected = onSeasonSelected,
                    isCompact = true,
                )
                LiveOnlyTogglePill(isLiveOnlyActive = isLiveOnlyActive, liveMatchCount = liveMatchCount, onToggleLiveOnly = onToggleLiveOnly)
            }
        }
    } else {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            dateBlock()
            LiveOnlyTogglePill(isLiveOnlyActive = isLiveOnlyActive, liveMatchCount = liveMatchCount, onToggleLiveOnly = onToggleLiveOnly)
        }
    }
}

@Composable
private fun MatchesLeagueAndStatusSection(
    stacked: Boolean,
    isMyClubsActive: Boolean,
    onToggleMyClubs: () -> Unit,
    selectedCompetitionId: String?,
    dynamicCompetitions: List<BigLeague>?,
    onLeagueSelected: (Int?, String?) -> Unit,
    selectedStatusFilter: MatchStatusFilter,
    isLiveOnlyActive: Boolean,
    onStatusFilterSelected: (MatchStatusFilter) -> Unit,
) {
    val activeCompetitionId = if (isMyClubsActive) null else selectedCompetitionId
    val handleLeagueSelected: (Int?, String?) -> Unit = { leagueId, competitionId ->
        if (isMyClubsActive) onToggleMyClubs()
        onLeagueSelected(leagueId, competitionId)
    }
    val renderItems: @Composable (Modifier, Boolean) -> Unit = { leagueModifier, fillStatus ->
        LeagueDropdownSelector(
            selectedCompetitionId = activeCompetitionId,
            dynamicCompetitions = dynamicCompetitions,
            onLeagueSelected = handleLeagueSelected,
            modifier = leagueModifier,
        )
        CompactSegmentedStatusPill(
            selectedStatusFilter = selectedStatusFilter,
            isLiveOnlyActive = isLiveOnlyActive,
            onStatusFilterSelected = onStatusFilterSelected,
            fillWidth = fillStatus,
        )
    }
    if (stacked) {
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            renderItems(Modifier.fillMaxWidth(), true)
        }
    } else {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            renderItems(Modifier.weight(1f), false)
        }
    }
}
