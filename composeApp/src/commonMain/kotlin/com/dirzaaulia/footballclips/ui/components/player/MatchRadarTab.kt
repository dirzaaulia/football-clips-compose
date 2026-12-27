package com.dirzaaulia.footballclips.ui.components.player

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.dirzaaulia.footballclips.data.model.remote.MatchTacticsDto
import com.dirzaaulia.footballclips.domain.model.Match
import com.dirzaaulia.footballclips.domain.model.MatchEvent
import com.dirzaaulia.footballclips.domain.model.PitchPlay
import com.dirzaaulia.footballclips.ui.score.companion.PitchRadarDeck
import com.dirzaaulia.footballclips.util.resolveDistinctTeamColors
import com.dirzaaulia.footballclips.util.toLegibleColor

@Composable
internal fun MatchRadarTab(
    match: Match,
    isLive: Boolean,
    tactics: MatchTacticsDto? = null,
    isProLabUnlocked: Boolean = true,
    onUpgradeToPro: (() -> Unit)? = null,
    onMinuteSelected: ((Int) -> Unit)? = null,
    selectedMinuteOverride: Int? = null,
    modifier: Modifier = Modifier,
) {
    val plays = remember(match.events, match.status) { buildPitchPlays(match = match, isLive = isLive) }
    val (homeColor, awayColor) = resolveDistinctTeamColors(
        match.homeColor?.toLegibleColor(Color(0xFFDFFF00)),
        match.awayColor?.toLegibleColor(Color(0xFF38BDF8)),
    )
    Column(modifier = modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        PitchRadarDeck(
            plays = plays,
            homeColor = homeColor,
            awayColor = awayColor,
            modifier = Modifier.fillMaxWidth(),
            tactics = tactics,
            homeTeam = match.homeTeamName,
            awayTeam = match.awayTeamName,
            isProLabUnlocked = isProLabUnlocked,
            onUpgradeToPro = onUpgradeToPro,
            selectedMinuteOverride = selectedMinuteOverride,
            onMinuteChange = onMinuteSelected,
        )
        MatchFanPollCard(
            matchId = match.id,
            homeName = match.homeTeamName,
            awayName = match.awayTeamName,
            playerRatings = tactics?.playerRatings.orEmpty(),
            homeColor = homeColor,
            awayColor = awayColor,
        )
    }
}

private fun buildPitchPlays(match: Match, isLive: Boolean): List<PitchPlay> {
    val events = match.events
    if (events.isNullOrEmpty()) return emptyList()
    return events.mapNotNull { it.toPitchPlay(match.homeTeamName, match.awayTeamName) }
}

private fun MatchEvent.toPitchPlay(homeTeamName: String, awayTeamName: String): PitchPlay? {
    val xPos = xCoord ?: return null
    val yPos = yCoord ?: return null
    val normalizedSide = side?.lowercase()?.takeIf { it == "home" || it == "away" }
    val team = when (normalizedSide) {
        "home" -> homeTeamName
        "away" -> awayTeamName
        else -> null
    }

    return PitchPlay(
        id = id ?: "${clock}_${type}_$player",
        clock = clock ?: "0'",
        period = period ?: 1,
        type = type ?: "event",
        typeText = typeText ?: (type ?: "Event"),
        text = text.ifBlank { "$player - ${typeText ?: type}" },
        teamName = team,
        player = player,
        side = normalizedSide,
        xPercent = xPos,
        yPercent = yPos,
        targetXPercent = targetXCoord,
        targetYPercent = targetYCoord,
    )
}
