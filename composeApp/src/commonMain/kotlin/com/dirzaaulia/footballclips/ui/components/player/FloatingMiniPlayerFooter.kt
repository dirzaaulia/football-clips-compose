package com.dirzaaulia.footballclips.ui.components.player

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.ui.theme.ObsidianSurfaceTier2
import com.dirzaaulia.footballclips.ui.theme.VoltLime

@Composable
internal fun FloatingMiniPlayerFooter(
    compName: String,
    hasScores: Boolean,
    isHidden: Boolean,
    isSpoilerFree: Boolean,
    homeScore: Int?,
    awayScore: Int?,
    onRevealScore: () -> Unit,
    onHideScore: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Text(
            text = compName.uppercase(),
            style = MaterialTheme.typography.labelMedium,
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
            color = VoltLime,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f, fill = false),
        )

        if (hasScores) {
            Spacer(Modifier.width(8.dp))
            MiniPlayerScoreChip(
                isHidden = isHidden,
                isSpoilerFree = isSpoilerFree,
                homeScore = homeScore,
                awayScore = awayScore,
                onRevealScore = onRevealScore,
                onHideScore = onHideScore,
            )
        }
    }
}

@Composable
private fun MiniPlayerScoreChip(
    isHidden: Boolean,
    isSpoilerFree: Boolean,
    homeScore: Int?,
    awayScore: Int?,
    onRevealScore: () -> Unit,
    onHideScore: () -> Unit,
) {
    Surface(
        shape = RoundedCornerShape(10.dp),
        color = ObsidianSurfaceTier2,
        border = BorderStroke(
            width = 1.dp,
            color = if (isHidden) VoltLime.copy(alpha = 0.45f) else MaterialTheme.colorScheme.outlineVariant,
        ),
        modifier = if (isHidden) Modifier.clickable(onClick = onRevealScore)
        else Modifier.clickable(enabled = isSpoilerFree, onClick = onHideScore),
    ) {
        MiniPlayerScoreChipContent(
            isHidden = isHidden,
            isSpoilerFree = isSpoilerFree,
            homeScore = homeScore,
            awayScore = awayScore,
        )
    }
}

@Composable
private fun MiniPlayerScoreChipContent(
    isHidden: Boolean,
    isSpoilerFree: Boolean,
    homeScore: Int?,
    awayScore: Int?,
) {
    Row(
        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (isHidden) {
            Icon(Icons.Default.Visibility, contentDescription = "Reveal Score", tint = VoltLime, modifier = Modifier.size(13.dp))
            Spacer(Modifier.width(4.dp))
            Text(text = "Score", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = VoltLime)
        } else {
            Text(
                text = "$homeScore - $awayScore",
                fontSize = 11.sp,
                fontWeight = FontWeight.Black,
                color = MaterialTheme.colorScheme.onSurface,
            )
            if (isSpoilerFree) {
                Spacer(Modifier.width(4.dp))
                Icon(
                    imageVector = Icons.Default.VisibilityOff,
                    contentDescription = "Hide Score",
                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.size(12.dp),
                )
            }
        }
    }
}
