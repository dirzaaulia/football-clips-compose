package com.dirzaaulia.footballclips.ui.components.player

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.data.model.remote.MatchTacticsDto
import com.dirzaaulia.footballclips.data.repository.MatchTacticsRepository
import com.dirzaaulia.footballclips.data.repository.buildFallbackTactics
import com.dirzaaulia.footballclips.domain.model.Match
import com.dirzaaulia.footballclips.util.toLegibleColor
import org.koin.core.context.GlobalContext

@Composable
fun MatchTacticalBoxscore(
    match: Match,
    isSpoilerFree: Boolean = false,
    modifier: Modifier = Modifier,
) {
    val tacticsRepo = remember {
        GlobalContext.getOrNull()?.runCatching { get<MatchTacticsRepository>() }?.getOrNull()
    }
    val tactics by produceState<MatchTacticsDto?>(
        initialValue = buildFallbackTactics(match),
        match.id,
        match.status,
    ) {
        if (tacticsRepo != null) {
            value = runCatching { tacticsRepo.getMatchTactics(match) }
                .getOrElse { buildFallbackTactics(match) }
        }
    }

    val isLive = match.isLive
    val hasEvents = !match.events.isNullOrEmpty()
    val hasStats = !match.statistics.isNullOrEmpty()
    val hasLineups = match.formations?.home?.starters?.isNotEmpty() == true ||
        match.formations?.away?.starters?.isNotEmpty() == true
    val hasStory = !match.editorialStory.isNullOrBlank()
    val hasTactics = tactics?.let {
        it.shotMap.isNotEmpty() || it.teamStats.isNotEmpty() || it.playerRatings.isNotEmpty()
    } == true

    if (!hasEvents && !hasStats && !hasLineups && !hasStory && !isLive && !hasTactics) return

    var isRevealed by rememberSaveable(match.id) { mutableStateOf(!isSpoilerFree || isLive) }
    var selectedTabIndex by rememberSaveable(match.id) { mutableStateOf(0) }
    val tabs = remember(hasEvents, hasStats, hasLineups, hasStory, isLive, hasTactics) {
        buildList {
            if (hasEvents) add("TIMELINE")
            if (hasEvents || isLive || hasTactics) add("PITCH RADAR")
            if (hasStats) add("STATISTICS")
            if (hasLineups) add("LINEUPS")
            if (hasStory) add("REPORT")
            if (isEmpty() && isLive) add("LIVE TELEMETRY")
        }
    }

    if (isSpoilerFree && !isRevealed && !isLive) {
        TacticalSpoilerGuardCard(onReveal = { isRevealed = true }, modifier = modifier)
        return
    }

    Card(
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceContainer),
        shape = RoundedCornerShape(14.dp),
        modifier = modifier.fillMaxWidth(),
    ) {
        Column(
            modifier = Modifier.fillMaxWidth().padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            if (tabs.size > 1) {
                TacticalBoxscoreTabRow(
                    tabs = tabs,
                    selectedTabIndex = selectedTabIndex,
                    onSelectTab = { selectedTabIndex = it },
                )
            } else {
                Text(
                    text = tabs.firstOrNull() ?: "Tactical Data",
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = FontWeight.Black,
                    color = MaterialTheme.colorScheme.primary,
                    letterSpacing = 0.5.sp,
                )
            }

            RenderTacticalBoxscoreContent(
                currentTab = tabs.getOrNull(selectedTabIndex) ?: tabs.firstOrNull(),
                match = match,
                isLive = isLive,
                tactics = tactics,
            )
        }
    }
}

@Composable
private fun RenderTacticalBoxscoreContent(
    currentTab: String?,
    match: Match,
    isLive: Boolean,
    tactics: MatchTacticsDto?,
) {
    when (currentTab) {
        "TIMELINE" -> {
            val hColor = match.homeColor.toLegibleColor(Color(0xFF7098F8))
            val aColor = match.awayColor.toLegibleColor(Color(0xFF4FC3F7))
            MatchEventsTimeline(
                events = match.events,
                homeName = match.homeTeamName,
                awayName = match.awayTeamName,
                homeColor = hColor,
                awayColor = aColor,
                isSpoilerFree = false,
            )
        }
        "PITCH RADAR" -> {
            MatchRadarTab(match = match, isLive = isLive, tactics = tactics)
            ProLabPreviewBanner(matchId = match.id)
        }
        "STATISTICS" -> TacticalStatisticsTab(match = match, tactics = tactics)
        "LINEUPS" -> TacticalLineupsTab(match = match)
        "REPORT" -> TacticalReportTab(match = match)
        "LIVE TELEMETRY" -> LiveMatchTelemetryTab(match = match)
    }
}
