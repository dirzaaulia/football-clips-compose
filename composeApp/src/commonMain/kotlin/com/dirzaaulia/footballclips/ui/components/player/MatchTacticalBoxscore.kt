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
import androidx.compose.ui.platform.LocalUriHandler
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
    onUpgradeToPro: (() -> Unit)? = null,
    modifier: Modifier = Modifier,
) {
    val tacticsRepo = remember { GlobalContext.getOrNull()?.runCatching { get<MatchTacticsRepository>() }?.getOrNull() }
    val tactics by produceState<MatchTacticsDto?>(
        initialValue = buildFallbackTactics(match),
        match.id, match.status, match.events?.size, match.homeScore, match.awayScore,
    ) {
        if (tacticsRepo != null) {
            value = runCatching { tacticsRepo.getMatchTactics(match) }.getOrElse { buildFallbackTactics(match) }
        }
    }
    val tabs = remember(match, tactics) { resolveTacticalTabs(match, tactics) }
    if (tabs.isEmpty()) return
    var isRevealed by rememberSaveable(match.id) { mutableStateOf(!isSpoilerFree || match.isLive) }
    if (isSpoilerFree && !isRevealed && !match.isLive) {
        TacticalSpoilerGuardCard(onReveal = { isRevealed = true }, modifier = modifier)
        return
    }
    TacticalBoxscoreCard(match, tactics, tabs, rememberIsProLabUnlocked(), onUpgradeToPro, modifier)
}

private fun resolveTacticalTabs(match: Match, tactics: MatchTacticsDto?): List<String> {
    val hasEvents = !match.events.isNullOrEmpty()
    val hasStats = !match.statistics.isNullOrEmpty()
    val hasLineups = match.formations?.home?.starters?.isNotEmpty() == true ||
        match.formations?.away?.starters?.isNotEmpty() == true
    val hasStory = !match.editorialStory.isNullOrBlank()
    val hasTactics = tactics?.let { it.shotMap.isNotEmpty() || it.teamStats.isNotEmpty() || it.playerRatings.isNotEmpty() } == true
    return buildList {
        if (hasEvents) add("TIMELINE")
        if (hasEvents || hasTactics) add("PITCH RADAR")
        if (hasStats) add("STATISTICS")
        if (hasLineups) add("LINEUPS")
        if (hasStory) add("REPORT")
        if (isEmpty() && match.isLive) add("LIVE STATS")
    }
}

@Composable
private fun TacticalBoxscoreCard(
    match: Match,
    tactics: MatchTacticsDto?,
    tabs: List<String>,
    isProLabUnlocked: Boolean,
    onUpgradeToPro: (() -> Unit)?,
    modifier: Modifier = Modifier,
) {
    var selectedTabKey by rememberSaveable(match.id) { mutableStateOf("") }
    var syncedMinute by rememberSaveable(match.id) { mutableStateOf(0) }
    val activeTab = tabs.firstOrNull { it == selectedTabKey } ?: tabs.firstOrNull().orEmpty()
    Card(
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceContainer),
        shape = RoundedCornerShape(14.dp),
        modifier = modifier.fillMaxWidth(),
    ) {
        Column(modifier = Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            if (tabs.size > 1) {
                TacticalBoxscoreTabRow(tabs, tabs.indexOf(activeTab).coerceAtLeast(0)) { idx ->
                    tabs.getOrNull(idx)?.let { selectedTabKey = it }
                }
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
                activeTab, match, match.isLive, tactics, isProLabUnlocked, onUpgradeToPro, syncedMinute,
            ) { syncedMinute = it }
        }
    }
}

@Composable
private fun rememberIsProLabUnlocked(): Boolean {
    val prefs = remember { GlobalContext.getOrNull()?.runCatching { get<PreferenceManager>() }?.getOrNull() }
    val billing = remember { GlobalContext.getOrNull()?.runCatching { get<BillingManager>() }?.getOrNull() }
    if (prefs == null && billing == null) return true
    val isAdsRemoved by (prefs?.isAdsRemoved ?: flowOf(false)).collectAsState(initial = false)
    val isPremium by (billing?.isPremium ?: flowOf(false)).collectAsState(initial = false)
    return isPremium || isAdsRemoved
}

@Composable
private fun RenderTacticalBoxscoreContent(
    currentTab: String,
    match: Match,
    isLive: Boolean,
    tactics: MatchTacticsDto?,
    isProLabUnlocked: Boolean,
    onUpgradeToPro: (() -> Unit)?,
    syncedMinute: Int,
    onMinuteChange: (Int) -> Unit,
) {
    val uriHandler = LocalUriHandler.current
    when (currentTab) {
        "TIMELINE" -> MatchEventsTimeline(
            events = match.events,
            homeName = match.homeTeamName,
            awayName = match.awayTeamName,
            homeColor = match.homeColor.toLegibleColor(Color(0xFF7098F8)),
            awayColor = match.awayColor.toLegibleColor(Color(0xFF4FC3F7)),
            isSpoilerFree = false,
        )
        "PITCH RADAR" -> MatchRadarTab(
            match = match,
            isLive = isLive,
            tactics = tactics,
            isProLabUnlocked = isProLabUnlocked,
            onUpgradeToPro = onUpgradeToPro ?: { runCatching { uriHandler.openUri("https://fc.dirzaaulia.com/settings") }; Unit },
            selectedMinuteOverride = syncedMinute,
            onMinuteSelected = onMinuteChange,
        )
        "STATISTICS" -> TacticalStatisticsTab(match, tactics, syncedMinute, onMinuteChange)
        "LINEUPS" -> TacticalLineupsTab(match = match, tactics = tactics)
        "REPORT" -> TacticalReportTab(match = match)
    }
}
