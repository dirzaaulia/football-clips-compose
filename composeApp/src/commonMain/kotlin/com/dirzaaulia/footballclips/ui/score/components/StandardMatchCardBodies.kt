package com.dirzaaulia.footballclips.ui.score.components

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.domain.model.Match
import com.dirzaaulia.footballclips.ui.components.common.GlassLogoBadge
import com.dirzaaulia.footballclips.ui.theme.MatchPulseRed
import com.dirzaaulia.footballclips.util.toProxyUrl

@Composable
internal fun DualRowFixtureBody(
    match: Match,
    showStatus: Boolean,
    showTeamName: Boolean,
    isSpoilerFree: Boolean,
    isRevealed: Boolean,
    onRevealClick: (() -> Unit)?,
    actionSlot: @Composable () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        if (showStatus) {
            FixtureLeftStatusColumn(match = match)
        }
        DualRowTeamsScoreColumn(
            match = match,
            showTeamName = showTeamName,
            isSpoilerFree = isSpoilerFree,
            isRevealed = isRevealed,
            onRevealClick = onRevealClick,
            modifier = Modifier.weight(1f),
        )
        actionSlot()
    }
}

@Composable
private fun DualRowTeamsScoreColumn(
    match: Match,
    showTeamName: Boolean,
    isSpoilerFree: Boolean,
    isRevealed: Boolean,
    onRevealClick: (() -> Unit)?,
    modifier: Modifier = Modifier,
) {
    val hasScore = match.isLive || match.isFinished
    val hideScore = isSpoilerFree && !isRevealed && !match.isLive
    val revealHandler = if (hideScore) onRevealClick else null
    val homeWon = match.isFinished && !hideScore && (match.homeScore ?: 0) > (match.awayScore ?: 0)
    val awayWon = match.isFinished && !hideScore && (match.awayScore ?: 0) > (match.homeScore ?: 0)
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        DualTeamScoreLine(
            name = match.homeTeamName,
            crest = match.homeTeamCrest,
            scoreText = resolveFixtureScoreText(hasScore, hideScore, match.homeScore),
            isLive = match.isLive,
            isMutedLoser = awayWon,
            showTeamName = showTeamName,
            onRevealClick = revealHandler,
        )
        DualTeamScoreLine(
            name = match.awayTeamName,
            crest = match.awayTeamCrest,
            scoreText = resolveFixtureScoreText(hasScore, hideScore, match.awayScore),
            isLive = match.isLive,
            isMutedLoser = homeWon,
            showTeamName = showTeamName,
            onRevealClick = revealHandler,
        )
        if (!hideScore && match.hasPenalties) {
            Text("PEN ${match.homePenalties} - ${match.awayPenalties}", fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, fontWeight = FontWeight.SemiBold)
        }
    }
}

@Composable
private fun FixtureLeftStatusColumn(match: Match) {
    val isLargeFont = LocalDensity.current.fontScale >= 1.5f
    val colWidth = if (isLargeFont) 76.dp else 54.dp
    Column(
        modifier = Modifier.width(colWidth),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        when {
            match.isLive -> LiveClockPill(match = match)
            match.isFinished -> {
                Text(
                    text = if (match.hasPenalties) "PEN" else "FT",
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    textAlign = TextAlign.Center,
                )
            }
            else -> {
                Text(
                    text = match.kickoffTime,
                    color = MaterialTheme.colorScheme.onSurface,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Black,
                    textAlign = TextAlign.Center,
                )
                Spacer(modifier = Modifier.height(1.dp))
                Text(
                    text = match.dateOnly.take(6),
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    fontSize = 11.sp,
                    textAlign = TextAlign.Center,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

@Composable
private fun LiveClockPill(match: Match) {
    val isPaused = match.status.equals("PAUSED", ignoreCase = true) ||
        match.displayClock?.equals("HT", ignoreCase = true) == true
    val cleanClock = match.displayClock?.replace("''", "'")?.replace("\"", "'")?.trim()
    val label = when {
        isPaused -> "HT"
        !cleanClock.isNullOrBlank() -> cleanClock
        else -> "LIVE"
    }
    Surface(
        shape = RoundedCornerShape(8.dp),
        color = MatchPulseRed.copy(alpha = 0.14f),
    ) {
        Text(
            text = label,
            color = MatchPulseRed,
            fontSize = 12.sp,
            fontWeight = FontWeight.Black,
            textAlign = TextAlign.Center,
            maxLines = 1,
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
        )
    }
}

private fun resolveFixtureScoreText(
    hasScore: Boolean,
    hideScore: Boolean,
    score: Int?,
): String? = when {
    !hasScore -> null
    hideScore -> "?"
    else -> "${score ?: 0}"
}

@Composable
private fun DualTeamScoreLine(
    name: String,
    crest: String?,
    scoreText: String?,
    isLive: Boolean,
    isMutedLoser: Boolean,
    showTeamName: Boolean,
    onRevealClick: (() -> Unit)?,
) {
    val isLargeFont = LocalDensity.current.fontScale >= 1.5f
    Row(
        modifier = Modifier.fillMaxWidth().then(if (onRevealClick != null) Modifier.clickable(onClick = onRevealClick) else Modifier),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        GlassLogoBadge(crest?.toProxyUrl(), contentDescription = name, size = 22.dp, padding = 2.dp)
        if (showTeamName) {
            Text(
                text = name,
                color = if (isMutedLoser) MaterialTheme.colorScheme.onSurfaceVariant else MaterialTheme.colorScheme.onSurface,
                fontSize = 13.sp,
                fontWeight = if (isMutedLoser) FontWeight.Medium else FontWeight.SemiBold,
                maxLines = if (isLargeFont) 2 else 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f),
            )
        } else {
            Spacer(modifier = Modifier.weight(1f))
        }
        if (scoreText != null) {
            val scoreColor = when {
                isLive -> MatchPulseRed
                isMutedLoser -> MaterialTheme.colorScheme.onSurfaceVariant
                else -> MaterialTheme.colorScheme.onSurface
            }
            Text(scoreText, color = scoreColor, fontSize = 14.sp, fontWeight = FontWeight.Black, maxLines = 1, softWrap = false)
        }
    }
}
