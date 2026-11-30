package com.dirzaaulia.footballclips.ui.components.player

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.wrapContentHeight
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.OpenInFull
import androidx.compose.material.icons.filled.Tv
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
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
import com.dirzaaulia.footballclips.ui.player.YouTubePlayerView

@Composable
fun FloatingMiniPlayer(
    item: HighlightUiItem?,
    videoId: String,
    isSpoilerFree: Boolean,
    onRestore: () -> Unit,
    onClose: () -> Unit,
    modifier: Modifier = Modifier
) {
    var isScoreRevealed by remember(item) { mutableStateOf(false) }
    val isHidden = isSpoilerFree && !isScoreRevealed

    val homeName: String
    val awayName: String
    val compName: String
    val homeScore: Int?
    val awayScore: Int?

    when (item) {
        is HighlightUiItem.OracleMatch -> {
            homeName = item.match.homeTeamName
            awayName = item.match.awayTeamName
            compName = item.match.competitionName
            homeScore = item.match.homeScore
            awayScore = item.match.awayScore
        }
        else -> {
            homeName = "Match"
            awayName = "Highlight"
            compName = "Football Highlights & Clips"
            homeScore = null
            awayScore = null
        }
    }

    val hasScores = homeScore != null && awayScore != null

    Card(
        modifier = modifier
            .width(360.dp)
            .wrapContentHeight(),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF101418)),
        border = BorderStroke(1.dp, Color(0xFF7098F8).copy(alpha = 0.5f)),
        elevation = CardDefaults.cardElevation(defaultElevation = 10.dp)
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            // Header Controls
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 10.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    modifier = Modifier.weight(1f),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(
                        imageVector = Icons.Default.Tv,
                        contentDescription = null,
                        tint = Color(0xFF7098F8),
                        modifier = Modifier.size(14.dp)
                    )
                    Spacer(Modifier.width(6.dp))
                    Text(
                        text = "$homeName vs $awayName",
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.ExtraBold,
                        color = Color.White,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconButton(
                        onClick = onRestore,
                        modifier = Modifier.size(24.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.OpenInFull,
                            contentDescription = "Expand Player",
                            tint = Color(0xFF7098F8),
                            modifier = Modifier.size(14.dp)
                        )
                    }
                    Spacer(Modifier.width(2.dp))
                    IconButton(
                        onClick = onClose,
                        modifier = Modifier.size(24.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Close,
                            contentDescription = "Close Player",
                            tint = Color.White.copy(alpha = 0.7f),
                            modifier = Modifier.size(14.dp)
                        )
                    }
                }
            }

            // 16:9 Video Player View
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .aspectRatio(16f / 9f)
            ) {
                val backupVideoId = when (item) {
                    is HighlightUiItem.OracleMatch -> item.match.backupHighlightVideoId
                    else -> null
                }
                val regionInfo = when (item) {
                    is HighlightUiItem.OracleMatch -> item.match.youtubeRegionInfo
                    else -> null
                }
                val backupRegionInfo = when (item) {
                    is HighlightUiItem.OracleMatch -> item.match.backupYoutubeRegionInfo
                    else -> null
                }
                YouTubePlayerView(
                    videoId = videoId,
                    backupVideoId = backupVideoId,
                    regionInfo = regionInfo,
                    backupRegionInfo = backupRegionInfo,
                    onDismiss = { onClose() },
                    modifier = Modifier.fillMaxSize()
                )
            }

            // Footer info bar
            FloatingMiniPlayerFooter(
                compName = compName,
                hasScores = hasScores,
                isHidden = isHidden,
                isSpoilerFree = isSpoilerFree,
                homeScore = homeScore,
                awayScore = awayScore,
                onRevealScore = { isScoreRevealed = true },
                onHideScore = { isScoreRevealed = false },
            )
        }
    }
}
