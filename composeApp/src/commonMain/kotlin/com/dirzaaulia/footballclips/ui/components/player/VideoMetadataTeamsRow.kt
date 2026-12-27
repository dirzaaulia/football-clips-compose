package com.dirzaaulia.footballclips.ui.components.player

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.dirzaaulia.footballclips.ui.components.common.GlassLogoBadge
import com.dirzaaulia.footballclips.util.toProxyUrl

@Composable
internal fun VideoMetadataTeamsRow(
    homeName: String,
    homeCrest: String,
    homeScore: Int?,
    awayName: String,
    awayCrest: String,
    awayScore: Int?,
    homePenalties: Int? = null,
    awayPenalties: Int? = null,
    homeColor: Color? = null,
    awayColor: Color? = null,
    isSpoilerFree: Boolean,
    onRevealClick: () -> Unit,
) {
    Card(
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceContainerHigh),
        shape = RoundedCornerShape(14.dp),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 12.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    GlassLogoBadge(
                        model = homeCrest.toProxyUrl(),
                        contentDescription = homeName,
                        size = 26.dp,
                        padding = 2.dp,
                    )
                    Text(
                        text = homeName,
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold,
                        color = homeColor ?: MaterialTheme.colorScheme.onSurface,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    GlassLogoBadge(
                        model = awayCrest.toProxyUrl(),
                        contentDescription = awayName,
                        size = 26.dp,
                        padding = 2.dp,
                    )
                    Text(
                        text = awayName,
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold,
                        color = awayColor ?: MaterialTheme.colorScheme.onSurface,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }

            Spacer(modifier = Modifier.width(16.dp))

            VideoScoreColumn(
                homeScore = homeScore,
                awayScore = awayScore,
                homePenalties = homePenalties,
                awayPenalties = awayPenalties,
                homeColor = homeColor,
                awayColor = awayColor,
                isSpoilerFree = isSpoilerFree,
                onRevealClick = onRevealClick,
            )
        }
    }
}

@Composable
private fun VideoScoreColumn(
    homeScore: Int?,
    awayScore: Int?,
    homePenalties: Int?,
    awayPenalties: Int?,
    homeColor: Color?,
    awayColor: Color?,
    isSpoilerFree: Boolean,
    onRevealClick: () -> Unit,
) {
    if (isSpoilerFree) {
        Surface(
            onClick = onRevealClick,
            color = MaterialTheme.colorScheme.surfaceVariant,
            shape = RoundedCornerShape(8.dp),
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp),
                modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp),
            ) {
                Icon(
                    imageVector = Icons.Default.VisibilityOff,
                    contentDescription = "Reveal Score",
                    modifier = Modifier.size(14.dp),
                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                Text(
                    text = "Reveal",
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
    } else {
        Column(
            horizontalAlignment = Alignment.End,
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            val hasPens = homePenalties != null && awayPenalties != null
            Text(
                text = (homeScore ?: "-").toString() + if (hasPens) " ($homePenalties)" else "",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Black,
                color = homeColor ?: MaterialTheme.colorScheme.primary,
            )
            Text(
                text = (awayScore ?: "-").toString() + if (hasPens) " ($awayPenalties)" else "",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Black,
                color = awayColor ?: MaterialTheme.colorScheme.primary,
            )
        }
    }
}
