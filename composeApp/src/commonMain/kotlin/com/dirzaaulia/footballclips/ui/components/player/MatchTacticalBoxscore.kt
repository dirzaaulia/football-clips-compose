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
import androidx.compose.runtime.collectAsState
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
import com.dirzaaulia.footballclips.data.billing.BillingManager
import com.dirzaaulia.footballclips.data.local.PreferenceManager
import com.dirzaaulia.footballclips.data.model.remote.MatchTacticsDto
import com.dirzaaulia.footballclips.data.repository.MatchTacticsRepository
import com.dirzaaulia.footballclips.data.repository.buildFallbackTactics
import com.dirzaaulia.footballclips.domain.model.Match
import com.dirzaaulia.footballclips.util.toLegibleColor
import kotlinx.coroutines.flow.flowOf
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
    val isProLabUnlocked = rememberIsProLabUnlocked(match.id)
    val hasEvents = !match.events.isNullOrEmpty()
    val hasStats = !match.statistics.isNullOrEmpty()
    val hasLineups = match.formations?.home?.starters?.isNotEmpty() == true ||
        match.formations?.away?.starters?.isNotEmpty() == true
    val hasStory = !match.editorialStory.isNullOrBlank()
    val hasTactics = tactics?.let {
        it.shotMap.isNotEmpty() || it.teamStats.isNotEmpty() || it.playerRatings.isNotEmpty()
    } == true

    if (!hasEvents && !hasStats && !hasLineups && !hasStory && !match.isLive && !hasTactics) return

    var isRevealed by rememberSaveable(match.id) { mutableStateOf(!isSpoilerFree || match.isLive) }
    val tabs = remember(hasEvents, hasStats, hasLineups, hasStory, match.isLive, hasTactics) {
        buildList {
            if (hasEvents) add("TIMELINE")
            if (hasEvents || match.isLive || hasTactics) add("PITCH RADAR")
            if (hasStats) add("STATISTICS")
            if (hasLineups) add("LINEUPS")
            if (hasStory) add("REPORT")
            if (isEmpty() && match.isLive) add("LIVE TELEMETRY")
        }
    }
    var selectedTabKey by rememberSaveable(match.id) { mutableStateOf("") }
    var syncedMinute by rememberSaveable(match.id) { mutableStateOf(120) }
    val activeTab = tabs.firstOrNull { it == selectedTabKey } ?: tabs.firstOrNull().orEmpty()
    val selectedTabIndex = tabs.indexOf(activeTab).coerceAtLeast(0)

    if (isSpoilerFree && !isRevealed && !match.isLive) {
        TacticalSpoilerGuardCard(onReveal = { isRevealed = true }, modifier = modifier)
        return
    }

    Card(
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceContainer),
        shape = RoundedCornerShape(14.dp),
        modifier = modifier.fillMaxWidth(),
    ) {
        Column(modifier = Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            if (tabs.size > 1) {
                TacticalBoxscoreTabRow(
                    tabs = tabs,
                    selectedTabIndex = selectedTabIndex,
                    onSelectTab = { idx -> tabs.getOrNull(idx)?.let { selectedTabKey = it } },
                )
            } else {
                Text(
                    text = activeTab.ifBlank { "Tactical Data" },
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = FontWeight.Black,
                    color = MaterialTheme.colorScheme.primary,
                    letterSpacing = 0.5.sp,
                )
            }
            RenderTacticalBoxscoreContent(
                currentTab = activeTab,
                match = match,
                isLive = match.isLive,
                tactics = tactics,
                isProLabUnlocked = isProLabUnlocked,
                syncedMinute = syncedMinute,
                onMinuteChange = { syncedMinute = it },
            )
        }
    }
}

@Composable
private fun rememberIsProLabUnlocked(matchId: Long): Boolean {
    val prefs = remember { GlobalContext.getOrNull()?.runCatching { get<PreferenceManager>() }?.getOrNull() }
    val billing = remember { GlobalContext.getOrNull()?.runCatching { get<BillingManager>() }?.getOrNull() }
    if (prefs == null && billing == null) return true
    val isAdsRemoved by (prefs?.isAdsRemoved ?: flowOf(false)).collectAsState(initial = false)
    val unlockedSet by (prefs?.unlockedProPreviewMatches ?: flowOf(emptySet())).collectAsState(initial = emptySet())
    val isPremium by (billing?.isPremium ?: flowOf(false)).collectAsState(initial = false)
    return isPremium || isAdsRemoved || unlockedSet.contains(matchId.toString())
}

@Composable
private fun RenderTacticalBoxscoreContent(
    currentTab: String,
    match: Match,
    isLive: Boolean,
    tactics: MatchTacticsDto?,
    isProLabUnlocked: Boolean,
    syncedMinute: Int,
    onMinuteChange: (Int) -> Unit,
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
            MatchRadarTab(
                match = match,
                isLive = isLive,
                tactics = tactics,
                isProLabUnlocked = isProLabUnlocked,
                selectedMinuteOverride = syncedMinute,
                onMinuteSelected = onMinuteChange,
            )
            ProLabPreviewBanner(matchId = match.id)
        }
        "STATISTICS" -> TacticalStatisticsTab(
            match = match,
            tactics = tactics,
            selectedMinute = syncedMinute,
            onMinuteSelected = onMinuteChange,
        )
        "LINEUPS" -> TacticalLineupsTab(match = match, tactics = tactics)
        "REPORT" -> TacticalReportTab(match = match)
        "LIVE TELEMETRY" -> LiveMatchTelemetryTab(match = match)
    }
}
