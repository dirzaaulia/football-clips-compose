package com.dirzaaulia.footballclips.ui.score.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.domain.model.Match
import com.dirzaaulia.footballclips.ui.theme.MatchPulseRed
import com.dirzaaulia.footballclips.ui.theme.VoltLime
import com.dirzaaulia.footballclips.ui.theme.VoltLimeDarkText

@Composable
fun StandardMatchCard(
    match: Match,
    modifier: Modifier = Modifier,
    showStatus: Boolean = true,
    showCompetitionHeader: Boolean = true,
    isSpoilerFree: Boolean = false,
    isRevealed: Boolean = false,
    isFavorite: Boolean = false,
    showTeamName: Boolean = true,
    onRevealClick: (() -> Unit)? = null,
    onWatchHighlightClick: ((String) -> Unit)? = null,
) {
    val borderColor = resolveFixtureCardBorderColor(match = match, isFavorite = isFavorite)
    Surface(
        modifier = modifier
            .fillMaxWidth()
            .then(
                if (!match.highlightVideoId.isNullOrEmpty() && onWatchHighlightClick != null) {
                    Modifier.clickable { onWatchHighlightClick(match.highlightVideoId) }
                } else {
                    Modifier
                },
            ),
        shape = RoundedCornerShape(14.dp),
        color = MaterialTheme.colorScheme.surfaceContainer,
        border = BorderStroke(
            width = if (isFavorite || match.isLive) 1.25.dp else 1.dp,
            color = borderColor,
        ),
        tonalElevation = 0.dp,
        shadowElevation = 2.dp,
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            if (showCompetitionHeader) {
                FixtureCompetitionBannerRow(match = match, isFavorite = isFavorite)
            }
            DualRowFixtureBody(
                match = match,
                showStatus = showStatus,
                showTeamName = showTeamName,
                isSpoilerFree = isSpoilerFree,
                isRevealed = isRevealed,
                onRevealClick = onRevealClick,
                actionSlot = {
                    DualRowFixtureActionSlot(
                        match = match,
                        isFavorite = isFavorite,
                        onWatchHighlightClick = onWatchHighlightClick,
                    )
                },
            )
        }
    }
}

@Composable
private fun resolveFixtureCardBorderColor(
    match: Match,
    isFavorite: Boolean,
): Color = when {
    match.isLive -> MatchPulseRed.copy(alpha = 0.55f)
    isFavorite -> VoltLime.copy(alpha = 0.65f)
    else -> MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.45f)
}

@Composable
private fun FixtureCompetitionBannerRow(
    match: Match,
    isFavorite: Boolean,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(start = 12.dp, end = 12.dp, top = 8.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        LeagueHeader(
            competitionName = match.competitionName,
            competitionId = match.competitionId,
            isDark = false,
            modifier = Modifier.weight(1f, fill = false),
        )
        if (isFavorite) {
            Spacer(modifier = Modifier.width(6.dp))
            Icon(
                imageVector = Icons.Default.Star,
                contentDescription = "Favorite",
                tint = Color(0xFFFFB300),
                modifier = Modifier.size(14.dp),
            )
        }
    }
}

@Composable
private fun DualRowFixtureActionSlot(
    match: Match,
    isFavorite: Boolean,
    onWatchHighlightClick: ((String) -> Unit)?,
) {
    val videoId = match.highlightVideoId
    val availability = match.viewerAvailability
    when {
        !videoId.isNullOrEmpty() && onWatchHighlightClick != null -> WatchHighlightPlayPill { onWatchHighlightClick(videoId) }
        isFavorite -> Icon(Icons.Default.Star, contentDescription = "Favorite", tint = Color(0xFFFFB300), modifier = Modifier.size(16.dp))
        availability != null && availability != "available" && match.isFinished -> {
            Spacer(modifier = Modifier.width(4.dp))
            Text("N/A", fontSize = 11.sp, color = MaterialTheme.colorScheme.outline, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}

@Composable
private fun WatchHighlightPlayPill(onClick: () -> Unit) {
    Box(
        contentAlignment = Alignment.Center,
        modifier = Modifier.minimumInteractiveComponentSize().clickable(onClick = onClick),
    ) {
        Surface(shape = CircleShape, color = VoltLime, modifier = Modifier.size(30.dp)) {
            Box(contentAlignment = Alignment.Center) {
                Icon(Icons.Default.PlayArrow, contentDescription = "Watch Highlight", tint = VoltLimeDarkText, modifier = Modifier.size(18.dp))
            }
        }
    }
}
