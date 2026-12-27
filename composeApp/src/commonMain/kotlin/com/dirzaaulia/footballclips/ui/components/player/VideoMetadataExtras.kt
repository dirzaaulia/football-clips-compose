package com.dirzaaulia.footballclips.ui.components.player

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Description
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.outlined.Flag
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.data.model.HighlightUiItem
import com.dirzaaulia.footballclips.ui.components.common.MarkdownText
import com.dirzaaulia.footballclips.util.MatchAnalysisUtils
import com.dirzaaulia.footballclips.util.shareText

@Composable
internal fun VideoMetadataHeader(
    leagueName: String,
    date: String,
    title: String,
    item: HighlightUiItem,
    onReportClick: (() -> Unit)? = null,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = leagueName.uppercase(),
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.primary,
            fontWeight = FontWeight.Black,
            letterSpacing = 1.sp,
        )
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Text(
                text = date,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            IconButton(
                onClick = {
                    val shareUrl = when (item) {
                        is HighlightUiItem.OracleMatch -> "https://fc.dirzaaulia.com/match/${item.match.id}"
                        else -> "https://fc.dirzaaulia.com"
                    }
                    shareText(
                        title = title,
                        text = "Watch highlights for $title on Football Highlights & Clips!",
                        url = shareUrl,
                    )
                },
                modifier = Modifier.minimumInteractiveComponentSize(),
            ) {
                Icon(
                    imageVector = Icons.Default.Share,
                    contentDescription = "Share match",
                    modifier = Modifier.size(18.dp),
                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            if (onReportClick != null && item is HighlightUiItem.OracleMatch) {
                IconButton(onClick = onReportClick, modifier = Modifier.minimumInteractiveComponentSize()) {
                    Icon(
                        imageVector = Icons.Outlined.Flag,
                        contentDescription = "Report wrong highlight",
                        modifier = Modifier.size(18.dp),
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        }
    }
}

@Composable
internal fun VideoMetadataAnalysis(
    item: HighlightUiItem,
    recapAnalysis: String,
    isSpoilerFree: Boolean,
    onRevealClick: () -> Unit,
) {
    val isUpcoming = item is HighlightUiItem.OracleMatch && MatchAnalysisUtils.isUpcoming(item.match)
    val isGuarded = !isUpcoming && isSpoilerFree
    val title = if (isUpcoming) "Match Preview" else "Match Summary"

    MatchCentreSectionCard(title = title, icon = Icons.Default.Description) {
        if (isGuarded) {
            Surface(
                onClick = onRevealClick,
                color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f),
                shape = RoundedCornerShape(8.dp),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text(
                    text = "Summary hidden in Spoiler-Free mode. Tap to reveal.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    lineHeight = 18.sp,
                    modifier = Modifier.padding(12.dp),
                )
            }
        } else {
            MarkdownText(markdown = recapAnalysis)
        }
    }
}
