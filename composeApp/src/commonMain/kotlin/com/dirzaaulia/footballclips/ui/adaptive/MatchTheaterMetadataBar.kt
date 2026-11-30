package com.dirzaaulia.footballclips.ui.adaptive

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.HelpOutline
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.data.model.HighlightUiItem
import com.dirzaaulia.footballclips.ui.components.common.GlassLogoBadge

@Composable
internal fun MatchTheaterMetadataBar(
    item: HighlightUiItem,
    title: String,
    date: String,
    isSpoilerFree: Boolean = false,
    onIssueClick: () -> Unit,
) {
    var isScoreRevealed by remember(item, isSpoilerFree) { mutableStateOf(!isSpoilerFree) }

    Surface(
        color = Color(0xFF181818),
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(1.dp, Color.White.copy(alpha = 0.1f)),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            MatchTheaterTeamsSummary(
                item = item,
                fallbackTitle = title,
                isSpoilerFree = isSpoilerFree,
                isScoreRevealed = isScoreRevealed,
                onRevealScore = { isScoreRevealed = true },
                modifier = Modifier.weight(1f, fill = false),
            )
            Spacer(Modifier.width(16.dp))
            MatchTheaterTrailingActions(date = date, onIssueClick = onIssueClick)
        }
    }
}

@Composable
private fun MatchTheaterTeamsSummary(
    item: HighlightUiItem,
    fallbackTitle: String,
    isSpoilerFree: Boolean,
    isScoreRevealed: Boolean,
    onRevealScore: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        modifier = modifier,
    ) {
        if (item is HighlightUiItem.OracleMatch) {
            TheaterTeamLabel(logoUrl = item.match.homeTeamCrest, teamName = item.match.homeTeamName)
            TheaterScorePill(
                match = item.match,
                isSpoilerFree = isSpoilerFree,
                isScoreRevealed = isScoreRevealed,
                onRevealScore = onRevealScore,
            )
            TheaterTeamLabel(logoUrl = item.match.awayTeamCrest, teamName = item.match.awayTeamName)
        } else {
            Text(
                text = fallbackTitle,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Black,
                color = Color.White,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

@Composable
private fun TheaterTeamLabel(logoUrl: String?, teamName: String) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        GlassLogoBadge(logoUrl = logoUrl, size = 26.dp, padding = 2.dp)
        Spacer(Modifier.width(6.dp))
        Text(
            text = teamName,
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.Bold,
            color = Color.White,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

@Composable
private fun TheaterScorePill(
    match: com.dirzaaulia.footballclips.domain.model.Match,
    isSpoilerFree: Boolean,
    isScoreRevealed: Boolean,
    onRevealScore: () -> Unit,
) {
    val pillBorder = BorderStroke(1.dp, Color.White.copy(alpha = 0.12f))
    val pillBg = Color.Black.copy(alpha = 0.5f)
    if (match.isLive || match.isFinished) {
        if (isSpoilerFree && !isScoreRevealed) {
            Surface(onClick = onRevealScore, color = pillBg, shape = RoundedCornerShape(6.dp), border = pillBorder) {
                Text(
                    text = "? : ?",
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Black,
                    color = Color.White.copy(alpha = 0.6f),
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                    letterSpacing = 1.sp,
                )
            }
        } else {
            Surface(color = pillBg, shape = RoundedCornerShape(6.dp), border = pillBorder) {
                Text(
                    text = "${match.homeScore ?: 0} : ${match.awayScore ?: 0}",
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Black,
                    color = if (match.isLive) Color(0xFFFF6B6B) else Color.White,
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                    letterSpacing = 1.sp,
                )
            }
        }
    } else {
        Surface(color = pillBg, shape = RoundedCornerShape(6.dp), border = pillBorder) {
            Text(
                text = match.formattedLocalKickoff,
                style = MaterialTheme.typography.labelMedium,
                fontWeight = FontWeight.Black,
                color = Color.White.copy(alpha = 0.9f),
                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
            )
        }
    }
}

@Composable
private fun MatchTheaterTrailingActions(date: String, onIssueClick: () -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Text(
            text = date,
            style = MaterialTheme.typography.labelMedium,
            color = Color.White.copy(alpha = 0.7f),
            fontWeight = FontWeight.Bold,
        )
        Surface(
            onClick = onIssueClick,
            color = Color.White.copy(alpha = 0.1f),
            shape = RoundedCornerShape(20.dp),
            border = BorderStroke(1.dp, Color.White.copy(alpha = 0.15f)),
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.padding(horizontal = 12.dp, vertical = 5.dp),
            ) {
                Icon(
                    imageVector = Icons.AutoMirrored.Filled.HelpOutline,
                    contentDescription = null,
                    tint = Color.White.copy(alpha = 0.9f),
                    modifier = Modifier.size(15.dp),
                )
                Spacer(Modifier.width(6.dp))
                Text(
                    text = "Playback Issue?",
                    style = MaterialTheme.typography.labelSmall,
                    fontWeight = FontWeight.Bold,
                    color = Color.White,
                )
            }
        }
    }
}
