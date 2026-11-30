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
internal fun StandardMatchHorizontalBody(
    match: Match,
    shouldShowName: Boolean,
    isSpoilerFree: Boolean,
    isRevealed: Boolean,
    onRevealClick: (() -> Unit)?,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceEvenly,
    ) {
        TeamItem(match.homeTeamName, match.homeTeamCrest, Modifier.weight(1f), shouldShowName)
        StandardMatchCenterColumn(match, isSpoilerFree, isRevealed, onRevealClick)
        TeamItem(match.awayTeamName, match.awayTeamCrest, Modifier.weight(1f), shouldShowName)
    }
}

@Composable
private fun StandardMatchCenterColumn(
    match: Match,
    isSpoilerFree: Boolean,
    isRevealed: Boolean,
    onRevealClick: (() -> Unit)?,
) {
    Column(
        modifier = Modifier.padding(horizontal = 12.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        if (match.isLive || match.isFinished) {
            StandardMatchCenterScore(match, isSpoilerFree, isRevealed, onRevealClick)
        } else {
            Surface(
                color = MaterialTheme.colorScheme.surfaceVariant,
                shape = RoundedCornerShape(8.dp),
            ) {
                Text(
                    text = "VS",
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 4.dp),
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Black,
                    color = MaterialTheme.colorScheme.outline,
                )
            }
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = match.formattedLocalKickoff,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                fontWeight = FontWeight.Bold,
                textAlign = TextAlign.Center,
            )
        }
    }
}

@Composable
private fun StandardMatchCenterScore(
    match: Match,
    isSpoilerFree: Boolean,
    isRevealed: Boolean,
    onRevealClick: (() -> Unit)?,
) {
    if (isSpoilerFree && !isRevealed && !match.isLive) {
        Text(
            text = "? - ?",
            modifier = Modifier
                .padding(horizontal = 12.dp, vertical = 6.dp)
                .then(if (onRevealClick != null) Modifier.clickable { onRevealClick() } else Modifier),
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.Black,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            letterSpacing = 2.sp,
        )
    } else {
        Text(
            text = "${match.homeScore ?: 0} - ${match.awayScore ?: 0}",
            style = MaterialTheme.typography.headlineLarge,
            fontWeight = FontWeight.ExtraBold,
            color = if (match.isLive) MatchPulseRed else MaterialTheme.colorScheme.onSurface,
            letterSpacing = 2.sp,
        )
        if (match.hasPenalties) {
            Text(
                text = "(${match.homePenalties} - ${match.awayPenalties} pen)",
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                fontWeight = FontWeight.Bold,
                textAlign = TextAlign.Center,
            )
        }
        if (match.isLive) {
            Spacer(modifier = Modifier.height(2.dp))
            Text(
                text = "KO ${match.kickoffTime}",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                fontWeight = FontWeight.Bold,
                textAlign = TextAlign.Center,
            )
        }
    }
}

@Composable
internal fun StandardMatchStackedBody(
    match: Match,
    isSpoilerFree: Boolean,
    isRevealed: Boolean,
    onRevealClick: (() -> Unit)?,
) {
    val hasScore = match.isLive || match.isFinished
    val hideScore = isSpoilerFree && !isRevealed && !match.isLive
    val revealHandler = if (hideScore) onRevealClick else null
    Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        StackedTeamScoreRow(
            name = match.homeTeamName,
            crest = match.homeTeamCrest,
            scoreText = resolveStackedScore(hasScore, hideScore, match.homeScore),
            isLive = match.isLive,
            onRevealClick = revealHandler,
        )
        StackedTeamScoreRow(
            name = match.awayTeamName,
            crest = match.awayTeamCrest,
            scoreText = resolveStackedScore(hasScore, hideScore, match.awayScore),
            isLive = match.isLive,
            onRevealClick = revealHandler,
        )
        StackedMatchMetaLine(match = match, hideScore = hideScore)
    }
}

private fun resolveStackedScore(hasScore: Boolean, hideScore: Boolean, score: Int?): String? = when {
    !hasScore -> null
    hideScore -> "?"
    else -> "${score ?: 0}"
}

@Composable
private fun StackedTeamScoreRow(
    name: String,
    crest: String?,
    scoreText: String?,
    isLive: Boolean,
    onRevealClick: (() -> Unit)?,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .then(if (onRevealClick != null) Modifier.clickable(onClick = onRevealClick) else Modifier),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        GlassLogoBadge(
            model = crest?.toProxyUrl(),
            contentDescription = name,
            size = 28.dp,
            padding = 3.dp,
        )
        Spacer(modifier = Modifier.width(10.dp))
        Text(
            text = name,
            style = MaterialTheme.typography.titleSmall,
            fontWeight = FontWeight.Bold,
            color = MaterialTheme.colorScheme.onSurface,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f),
        )
        if (scoreText != null) {
            Spacer(modifier = Modifier.width(8.dp))
            Text(
                text = scoreText,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Black,
                color = if (isLive) MatchPulseRed else MaterialTheme.colorScheme.onSurface,
                maxLines = 1,
                softWrap = false,
            )
        }
    }
}

@Composable
private fun StackedMatchMetaLine(
    match: Match,
    hideScore: Boolean,
) {
    val metaText = when {
        !match.isLive && !match.isFinished -> "VS \u00B7 ${match.formattedLocalKickoff}"
        !hideScore && match.hasPenalties -> "(${match.homePenalties} - ${match.awayPenalties} pen)"
        match.isLive -> "KO ${match.kickoffTime}"
        else -> null
    }
    if (metaText != null) {
        Text(
            text = metaText,
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            fontWeight = FontWeight.SemiBold,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}
