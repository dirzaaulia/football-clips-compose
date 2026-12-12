package com.dirzaaulia.footballclips.ui.score.components

import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dirzaaulia.footballclips.data.model.remote.BigLeague
import com.dirzaaulia.footballclips.ui.components.common.UnifiedScreenTopBar
import com.dirzaaulia.footballclips.ui.components.filter.LeagueDropdownSelector

@Composable
fun StandingsTopBar(
    isLarge: Boolean,
    isLandscape: Boolean,
    horizontalPadding: Dp,
    selectedSeason: Int,
    onSeasonSelected: (Int) -> Unit,
    isPremium: Boolean = false,
    onOpenHub: () -> Unit = {},
    onShowPaywall: () -> Unit = {},
    selectedCompetitionId: String?,
    dynamicCompetitions: List<BigLeague>?,
    onLeagueSelected: (Int?, String?) -> Unit,
    modifier: Modifier = Modifier,
) {
    UnifiedScreenTopBar(
        title = "Standings",
        isWeb = isLarge,
        isLandscape = isLandscape,
        isPremium = isPremium,
        selectedSeason = selectedSeason,
        onSeasonSelected = onSeasonSelected,
        onOpenHub = onOpenHub,
        onShowPaywall = onShowPaywall,
        modifier = modifier,
        extraActions = {
            if (isLarge || isLandscape) {
                LeagueDropdownSelector(
                    selectedCompetitionId = selectedCompetitionId ?: "PL",
                    dynamicCompetitions = dynamicCompetitions,
                    onLeagueSelected = onLeagueSelected,
                    showAll = false,
                    modifier = Modifier.padding(end = 8.dp),
                )
            }
        },
        subHeaderContent = if (!isLarge && !isLandscape) {
            {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = horizontalPadding, vertical = 4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    LeagueDropdownSelector(
                        selectedCompetitionId = selectedCompetitionId ?: "PL",
                        dynamicCompetitions = dynamicCompetitions,
                        onLeagueSelected = onLeagueSelected,
                        showAll = false,
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
            }
        } else {
            null
        },
    )
}
