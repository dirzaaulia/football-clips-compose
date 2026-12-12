package com.dirzaaulia.footballclips.ui.components.player

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.data.model.HighlightUiItem
import com.dirzaaulia.footballclips.ui.player.YouTubePlayerView
import com.dirzaaulia.footballclips.ui.theme.ObsidianSurfaceTier1
import com.dirzaaulia.footballclips.ui.theme.VoltLime

@Composable
fun FloatingMiniPlayer(
    item: HighlightUiItem?,
    videoId: String,
    isSpoilerFree: Boolean,
    onRestore: () -> Unit,
    onClose: () -> Unit,
    modifier: Modifier = Modifier,
    dragModifier: Modifier = Modifier,
    playerWidth: Dp = 280.dp,
) {
    var isScoreRevealed by remember(item) { mutableStateOf(false) }
    val match = (item as? HighlightUiItem.OracleMatch)?.match
    val homeName = match?.homeTeamName ?: "Match"
    val awayName = match?.awayTeamName ?: "Highlight"
    val compName = match?.competitionName ?: "Football Highlights & Clips"
    val hasScores = match?.homeScore != null && match.awayScore != null

    Card(
        modifier = modifier
            .width(playerWidth)
            .wrapContentHeight(),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = ObsidianSurfaceTier1),
        border = BorderStroke(1.dp, VoltLime.copy(alpha = 0.4f)),
        elevation = CardDefaults.cardElevation(defaultElevation = 14.dp),
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            MiniPlayerHeaderBar(
                title = "$homeName vs $awayName",
                onRestore = onRestore,
                onClose = onClose,
                modifier = dragModifier,
            )

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .aspectRatio(16f / 9f),
            ) {
                YouTubePlayerView(
                    videoId = videoId,
                    backupVideoId = match?.backupHighlightVideoId,
                    regionInfo = match?.youtubeRegionInfo,
                    backupRegionInfo = match?.backupYoutubeRegionInfo,
                    onDismiss = { onClose() },
                    modifier = Modifier.fillMaxSize(),
                )
            }

            FloatingMiniPlayerFooter(
                compName = compName,
                hasScores = hasScores,
                isHidden = isSpoilerFree && !isScoreRevealed,
                isSpoilerFree = isSpoilerFree,
                homeScore = match?.homeScore,
                awayScore = match?.awayScore,
                onRevealScore = { isScoreRevealed = true },
                onHideScore = { isScoreRevealed = false },
                modifier = dragModifier,
            )
        }
    }
}

@Composable
private fun MiniPlayerHeaderBar(
    title: String,
    onRestore: () -> Unit,
    onClose: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 6.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Box(
            modifier = Modifier
                .width(32.dp)
                .height(3.5.dp)
                .clip(RoundedCornerShape(50))
                .background(VoltLime.copy(alpha = 0.45f)),
        )
        Spacer(Modifier.height(4.dp))
        MiniPlayerHeaderActions(title = title, onRestore = onRestore, onClose = onClose)
    }
}

@Composable
private fun MiniPlayerHeaderActions(
    title: String,
    onRestore: () -> Unit,
    onClose: () -> Unit,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Row(modifier = Modifier.weight(1f), verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Default.Tv, contentDescription = null, tint = VoltLime, modifier = Modifier.size(15.dp))
            Spacer(Modifier.width(6.dp))
            Text(
                text = title,
                style = MaterialTheme.typography.labelMedium,
                fontSize = 12.sp,
                fontWeight = FontWeight.ExtraBold,
                color = MaterialTheme.colorScheme.onSurface,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onRestore, modifier = Modifier.size(32.dp)) {
                Icon(Icons.Default.OpenInFull, contentDescription = "Expand Player", tint = VoltLime, modifier = Modifier.size(16.dp))
            }
            IconButton(onClick = onClose, modifier = Modifier.size(32.dp)) {
                Icon(
                    imageVector = Icons.Default.Close,
                    contentDescription = "Close Player",
                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.size(16.dp),
                )
            }
        }
    }
}
