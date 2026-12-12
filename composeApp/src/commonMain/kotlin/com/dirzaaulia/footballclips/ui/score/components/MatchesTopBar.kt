package com.dirzaaulia.footballclips.ui.score.components

import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.dirzaaulia.footballclips.data.model.remote.BigLeague
import com.dirzaaulia.footballclips.ui.components.common.UnifiedScreenTopBar
import com.dirzaaulia.footballclips.ui.score.DateOption
import com.dirzaaulia.footballclips.ui.score.MatchStatusFilter

@Composable
fun MatchesTopBar(
    isWeb: Boolean,
    isPremium: Boolean = false,
    isSpoilerFreeMode: Boolean,
    onToggleSpoilerFree: () -> Unit,
    favoriteClubsCount: Int,
    isMyClubsActive: Boolean,
    onToggleMyClubs: () -> Unit,
    onOpenMyClubsSheet: () -> Unit,
    isLiveOnlyActive: Boolean = false,
    onToggleLiveOnly: () -> Unit = {},
    liveMatchCount: Int = 0,
    dates: List<DateOption>,
    selectedDate: String?,
    onDateSelected: (String?) -> Unit,
    selectedCompetitionId: String?,
    onLeagueSelected: (Int?, String?) -> Unit,
    dynamicCompetitions: List<BigLeague>? = null,
    selectedSeason: Int = 2026,
    onSeasonSelected: (Int) -> Unit = {},
    selectedStatusFilter: MatchStatusFilter = MatchStatusFilter.ALL,
    onStatusFilterSelected: (MatchStatusFilter) -> Unit = {},
    onOpenHub: () -> Unit = {},
    onShowPaywall: () -> Unit = {},
    modifier: Modifier = Modifier,
) {
    UnifiedScreenTopBar(
        title = "Fixtures",
        isWeb = isWeb,
        isPremium = isPremium,
        selectedSeason = selectedSeason,
        onSeasonSelected = onSeasonSelected,
        onOpenHub = onOpenHub,
        onShowPaywall = onShowPaywall,
        modifier = modifier,
        extraActions = {
            if (isWeb) {
                IconButton(
                    onClick = onToggleSpoilerFree,
                    modifier = Modifier.padding(end = 8.dp),
                ) {
                    Icon(
                        imageVector = if (isSpoilerFreeMode) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                        contentDescription = "Spoiler-Free Mode",
                        tint = if (isSpoilerFreeMode) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface,
                    )
                }
            }
        },
        subHeaderContent = if (isWeb) {
            {
                MatchesTopBarWebFilters(
                    horizontalPadding = 32.dp,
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
            }
        } else {
            null
        },
    )
}
