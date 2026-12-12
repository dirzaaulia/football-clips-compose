package com.dirzaaulia.footballclips.ui.score

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.PrimaryTabRow
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.data.model.remote.BigLeague
import com.dirzaaulia.footballclips.domain.model.Match
import com.dirzaaulia.footballclips.ui.components.ad.BannerAdItem
import com.dirzaaulia.footballclips.ui.components.ad.NativeAdStyle
import com.dirzaaulia.footballclips.ui.components.common.EmptyState
import com.dirzaaulia.footballclips.ui.score.components.KnockoutBracketView
import com.dirzaaulia.footballclips.ui.score.components.LeagueStandingsTable
import com.dirzaaulia.footballclips.ui.score.components.StandingsTableSkeleton
import com.dirzaaulia.footballclips.ui.score.components.StandingsTopBar

@Composable
fun StandingsScreen(
    state: StandingsState,
    isAdsRemoved: Boolean = false,
    selectedCompetitionId: String? = null,
    dynamicCompetitions: List<BigLeague>? = null,
    selectedSeason: Int = 2026,
    favoriteClubsCount: Int = 0,
    onShowMyClubs: () -> Unit = {},
    onLeagueSelected: (Int?, String?) -> Unit = { _, _ -> },
    onSeasonSelected: (Int) -> Unit = {},
    onMatchClick: (Match) -> Unit = {},
    onNavigateToSettings: () -> Unit = {},
    onOpenHub: () -> Unit = {},
    onShowPaywall: () -> Unit = {},
    onRetry: () -> Unit,
    modifier: Modifier = Modifier,
) {
    var hybridStage by remember(selectedCompetitionId) { mutableStateOf("league") }
    val currentComp = dynamicCompetitions?.firstOrNull { it.id.equals(selectedCompetitionId, ignoreCase = true) }
    val isCup = currentComp?.isCup == true || selectedCompetitionId in setOf("FAC", "EFL", "CDR", "DFB", "CIT")
    val isHybrid = currentComp?.isHybrid == true || currentComp?.isInternational == true ||
        selectedCompetitionId in setOf("CL", "EL", "ECL", "UNL", "CNL", "WCQ_CONMEBOL")
    BoxWithConstraints(modifier = modifier.fillMaxSize()) {
        val isLandscape = maxHeight < 480.dp && maxWidth >= 480.dp
        val isLarge = maxWidth >= 600.dp && !isLandscape
        val bottomLegendPadding = if (isLarge || isLandscape) 16.dp else 90.dp
        val horizontalPadding = if (maxWidth >= 840.dp) 32.dp else if (isLarge) 24.dp else 16.dp
        StandingsScaffold(
            state, isAdsRemoved, isLarge, isLandscape, isCup, isHybrid, hybridStage,
            { hybridStage = it }, horizontalPadding, bottomLegendPadding, selectedCompetitionId,
            dynamicCompetitions, selectedSeason, onSeasonSelected, onOpenHub, onShowPaywall,
            onLeagueSelected, onMatchClick, onRetry,
        )
    }
}

@Composable
private fun StandingsScaffold(
    state: StandingsState,
    isAdsRemoved: Boolean,
    isLarge: Boolean,
    isLandscape: Boolean,
    isCup: Boolean,
    isHybrid: Boolean,
    hybridStage: String,
    onHybridStageChange: (String) -> Unit,
    horizontalPadding: androidx.compose.ui.unit.Dp,
    bottomLegendPadding: androidx.compose.ui.unit.Dp,
    selectedCompetitionId: String?,
    dynamicCompetitions: List<BigLeague>?,
    selectedSeason: Int,
    onSeasonSelected: (Int) -> Unit,
    onOpenHub: () -> Unit,
    onShowPaywall: () -> Unit,
    onLeagueSelected: (Int?, String?) -> Unit,
    onMatchClick: (Match) -> Unit,
    onRetry: () -> Unit,
) {
    Scaffold(
        modifier = Modifier.fillMaxSize(),
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        topBar = {
            StandingsTopBar(
                isLarge, isLandscape, horizontalPadding, selectedSeason, onSeasonSelected,
                isAdsRemoved, onOpenHub, onShowPaywall, selectedCompetitionId, dynamicCompetitions, onLeagueSelected,
            )
        },
    ) { innerPadding ->
        StandingsScaffoldBody(
            state, isCup, isHybrid, hybridStage, onHybridStageChange, isAdsRemoved,
            horizontalPadding, bottomLegendPadding, selectedCompetitionId, onMatchClick, onRetry,
            Modifier.fillMaxSize().padding(innerPadding),
        )
    }
}

@Composable
private fun StandingsScaffoldBody(
    state: StandingsState,
    isCup: Boolean,
    isHybrid: Boolean,
    hybridStage: String,
    onHybridStageChange: (String) -> Unit,
    isAdsRemoved: Boolean,
    horizontalPadding: androidx.compose.ui.unit.Dp,
    bottomLegendPadding: androidx.compose.ui.unit.Dp,
    selectedCompetitionId: String?,
    onMatchClick: (Match) -> Unit,
    onRetry: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Box(modifier = modifier, contentAlignment = Alignment.Center) {
        when (state) {
            is StandingsState.Loading -> StandingsTableSkeleton(modifier = Modifier.fillMaxSize())
            is StandingsState.Error -> EmptyState("Failed to Load Standings", state.message, onActionClick = onRetry, actionText = "Try Again")
            is StandingsState.Success -> StandingsContent(
                state, isCup, isHybrid, hybridStage, onHybridStageChange,
                isAdsRemoved, horizontalPadding, bottomLegendPadding, selectedCompetitionId, onMatchClick,
            )
        }
    }
}

@Composable
private fun StandingsContent(
    state: StandingsState.Success,
    isCup: Boolean,
    isHybrid: Boolean,
    hybridStage: String,
    onHybridStageChange: (String) -> Unit,
    isAdsRemoved: Boolean,
    horizontalPadding: androidx.compose.ui.unit.Dp,
    bottomLegendPadding: androidx.compose.ui.unit.Dp,
    selectedCompetitionId: String?,
    onMatchClick: (Match) -> Unit,
) {
    when {
        isCup -> CupBracketContent(state, isAdsRemoved, horizontalPadding, onMatchClick)
        isHybrid -> HybridStandingsContent(
            state, hybridStage, onHybridStageChange, isAdsRemoved,
            horizontalPadding, bottomLegendPadding, selectedCompetitionId, onMatchClick,
        )
        else -> Column(modifier = Modifier.fillMaxSize().padding(horizontal = horizontalPadding)) {
            LeagueStandingsTable(state.standings, bottomLegendPadding, selectedCompetitionId, isAdsRemoved)
        }
    }
}

@Composable
private fun CupBracketContent(
    state: StandingsState.Success,
    isAdsRemoved: Boolean,
    horizontalPadding: androidx.compose.ui.unit.Dp,
    onMatchClick: (Match) -> Unit,
) {
    if (state.knockoutMatches.isEmpty()) {
        EmptyState("No Cup Matches Available", "Cup fixtures and bracket data are currently unavailable.")
        return
    }
    Column(modifier = Modifier.fillMaxSize().padding(horizontal = horizontalPadding)) {
        KnockoutBracketView(state.knockoutMatches, onMatchClick, modifier = Modifier.fillMaxWidth().weight(1f))
        if (!isAdsRemoved) {
            BannerAdItem(modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp), style = NativeAdStyle.MATCH)
        }
    }
}

@Composable
private fun HybridStandingsContent(
    state: StandingsState.Success,
    hybridStage: String,
    onHybridStageChange: (String) -> Unit,
    isAdsRemoved: Boolean,
    horizontalPadding: androidx.compose.ui.unit.Dp,
    bottomLegendPadding: androidx.compose.ui.unit.Dp,
    selectedCompetitionId: String?,
    onMatchClick: (Match) -> Unit,
) {
    Column(modifier = Modifier.fillMaxSize().padding(horizontal = horizontalPadding)) {
        PrimaryTabRow(
            selectedTabIndex = if (hybridStage == "league") 0 else 1,
            containerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.4f),
            contentColor = MaterialTheme.colorScheme.primary,
            modifier = Modifier.padding(vertical = 8.dp).clip(RoundedCornerShape(12.dp)),
        ) {
            val leagueLabel = if (selectedCompetitionId in setOf("CL", "EL", "ECL")) "League Phase (36 Teams)" else "Group Stage"
            Tab(hybridStage == "league", onClick = { onHybridStageChange("league") }, text = { Text(leagueLabel, fontWeight = FontWeight.Bold, fontSize = 13.sp) })
            Tab(hybridStage == "knockout", onClick = { onHybridStageChange("knockout") }, text = { Text("Knockout Bracket", fontWeight = FontWeight.Bold, fontSize = 13.sp) })
        }
        if (hybridStage == "knockout") {
            KnockoutBracketView(state.knockoutMatches, onMatchClick, modifier = Modifier.fillMaxWidth().weight(1f))
            if (!isAdsRemoved) BannerAdItem(modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp), style = NativeAdStyle.MATCH)
        } else {
            LeagueStandingsTable(state.standings, bottomLegendPadding, selectedCompetitionId, isAdsRemoved)
        }
    }
}
