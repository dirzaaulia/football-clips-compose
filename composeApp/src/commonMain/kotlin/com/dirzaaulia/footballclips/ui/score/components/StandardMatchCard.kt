package com.dirzaaulia.footballclips.ui.score.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.domain.model.Match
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
    BoxWithConstraints(modifier = modifier.fillMaxWidth()) {
        val useStackedLayout = maxWidth < 300.dp || LocalDensity.current.fontScale >= 1.5f
        val shouldShowName = showTeamName && maxHeight >= 300.dp

        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .then(
                    if (!match.highlightVideoId.isNullOrEmpty() && onWatchHighlightClick != null) {
                        Modifier.clickable { onWatchHighlightClick(match.highlightVideoId) }
                    } else {
                        Modifier
                    },
                ),
            shape = RoundedCornerShape(14.dp),
            color = MaterialTheme.colorScheme.surface,
            border = BorderStroke(
                width = if (isFavorite) 1.5.dp else 1.dp,
                color = if (isFavorite) MaterialTheme.colorScheme.primary.copy(alpha = 0.6f) else MaterialTheme.colorScheme.outline,
            ),
            tonalElevation = 0.dp,
            shadowElevation = 2.dp,
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp, vertical = 12.dp),
            ) {
                StandardMatchHeader(
                    match = match,
                    showCompetitionHeader = showCompetitionHeader,
                    isFavorite = isFavorite,
                    showStatus = showStatus,
                )

                Spacer(modifier = Modifier.height(8.dp))

                if (useStackedLayout) {
                    StandardMatchStackedBody(
                        match = match,
                        isSpoilerFree = isSpoilerFree,
                        isRevealed = isRevealed,
                        onRevealClick = onRevealClick,
                    )
                } else {
                    StandardMatchHorizontalBody(
                        match = match,
                        shouldShowName = shouldShowName,
                        isSpoilerFree = isSpoilerFree,
                        isRevealed = isRevealed,
                        onRevealClick = onRevealClick,
                    )
                }

                StandardMatchBottomAction(match = match, onWatchHighlightClick = onWatchHighlightClick)
            }
        }
    }
}

@Composable
private fun StandardMatchHeader(
    match: Match,
    showCompetitionHeader: Boolean,
    isFavorite: Boolean,
    showStatus: Boolean,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Row(
            modifier = Modifier.weight(1f, fill = false),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (showCompetitionHeader) {
                LeagueHeader(
                    competitionName = match.competitionName,
                    competitionId = match.competitionId,
                    isDark = false,
                )
            } else {
                val roundLabel = match.roundName ?: match.matchday?.let { "Matchday $it" } ?: ""
                if (roundLabel.isNotBlank()) {
                    Text(
                        text = roundLabel,
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.SemiBold,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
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

        if (showStatus) {
            Spacer(modifier = Modifier.width(8.dp))
            MatchStatusBadge(match = match)
        }
    }
}

@Composable
private fun StandardMatchBottomAction(
    match: Match,
    onWatchHighlightClick: ((String) -> Unit)?,
) {
    val availability = match.viewerAvailability
    val isPlayable = !match.highlightVideoId.isNullOrEmpty()
    val isUnverified = false

    if (isPlayable && onWatchHighlightClick != null) {
        Spacer(modifier = Modifier.height(14.dp))
        FilledTonalButton(
            onClick = { onWatchHighlightClick(match.highlightVideoId.orEmpty()) },
            modifier = Modifier.fillMaxWidth().heightIn(min = 38.dp),
            shape = RoundedCornerShape(10.dp),
            colors = ButtonDefaults.filledTonalButtonColors(
                containerColor = VoltLime,
                contentColor = VoltLimeDarkText,
            ),
            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
        ) {
            Icon(Icons.Default.PlayArrow, contentDescription = null, modifier = Modifier.size(18.dp))
            Spacer(modifier = Modifier.width(6.dp))
            Text(
                text = "Watch Highlight",
                style = MaterialTheme.typography.labelMedium,
                fontWeight = FontWeight.Black,
                letterSpacing = 0.3.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    } else if (isUnverified && onWatchHighlightClick != null) {
        Spacer(modifier = Modifier.height(14.dp))
        OutlinedButton(
            onClick = { onWatchHighlightClick(match.externalVideoId.orEmpty()) },
            modifier = Modifier.fillMaxWidth().heightIn(min = 38.dp),
            shape = RoundedCornerShape(10.dp),
            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
        ) {
            Text(
                text = "Availability not verified · YouTube ↗",
                style = MaterialTheme.typography.labelSmall,
                fontWeight = FontWeight.Bold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    } else if (availability != null && availability != "available" && match.isFinished) {
        Spacer(modifier = Modifier.height(14.dp))
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.Center) {
            val label = when (availability) {
                "country_blocked" -> "Unavailable in your country"
                "not_found" -> "Highlight not found"
                "unavailable" -> "Video unavailable"
                else -> "Availability not verified"
            }
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.outline,
                fontWeight = FontWeight.Medium,
            )
        }
    } else {
        Spacer(modifier = Modifier.height(14.dp))
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.Center) {
            Text(
                text = match.dateOnly,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                fontWeight = FontWeight.Medium,
            )
        }
    }
}
