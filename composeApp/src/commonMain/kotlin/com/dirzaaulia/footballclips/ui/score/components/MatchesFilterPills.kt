package com.dirzaaulia.footballclips.ui.score.components

import androidx.compose.animation.core.animateDpAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.ui.score.MatchStatusFilter

@Composable
internal fun LiveOnlyTogglePill(
    isLiveOnlyActive: Boolean,
    liveMatchCount: Int,
    onToggleLiveOnly: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        modifier = modifier
            .clip(RoundedCornerShape(14.dp))
            .clickable { onToggleLiveOnly() }
            .padding(horizontal = 6.dp, vertical = 4.dp),
    ) {
        Box(
            modifier = Modifier
                .size(7.dp)
                .clip(CircleShape)
                .background(
                    if (isLiveOnlyActive || liveMatchCount > 0) Color(0xFFEF4444)
                    else MaterialTheme.colorScheme.outline,
                ),
        )
        Text(
            text = if (liveMatchCount > 0) "Live ($liveMatchCount)" else "Live",
            fontSize = 11.sp,
            fontWeight = if (isLiveOnlyActive) FontWeight.Bold else FontWeight.Medium,
            color = if (isLiveOnlyActive) Color(0xFFEF4444) else MaterialTheme.colorScheme.onSurfaceVariant,
            maxLines = 1,
            softWrap = false,
        )
        LiveSwitchTrack(isLiveOnlyActive = isLiveOnlyActive)
    }
}

@Composable
private fun LiveSwitchTrack(isLiveOnlyActive: Boolean) {
    val thumbOffset by animateDpAsState(
        targetValue = if (isLiveOnlyActive) 17.dp else 2.dp,
        label = "liveSwitchThumb",
    )
    Box(
        modifier = Modifier
            .width(34.dp)
            .height(18.dp)
            .clip(RoundedCornerShape(9.dp))
            .background(
                if (isLiveOnlyActive) Color(0xFFEF4444)
                else MaterialTheme.colorScheme.surfaceVariant,
            )
            .border(
                width = 1.dp,
                color = if (isLiveOnlyActive) Color(0xFFDC2626) else MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f),
                shape = RoundedCornerShape(9.dp),
            ),
        contentAlignment = Alignment.CenterStart,
    ) {
        Box(
            modifier = Modifier
                .offset(x = thumbOffset)
                .size(14.dp)
                .clip(CircleShape)
                .background(if (isLiveOnlyActive) Color.White else MaterialTheme.colorScheme.outline),
        )
    }
}

@Composable
internal fun CompactSegmentedStatusPill(
    selectedStatusFilter: MatchStatusFilter,
    isLiveOnlyActive: Boolean,
    onStatusFilterSelected: (MatchStatusFilter) -> Unit,
    modifier: Modifier = Modifier,
    fillWidth: Boolean = false,
    liveMatchCount: Int = 0,
) {
    val activeFilter = if (isLiveOnlyActive) MatchStatusFilter.LIVE else selectedStatusFilter
    Row(
        modifier = modifier
            .then(if (fillWidth) Modifier.fillMaxWidth() else Modifier)
            .heightIn(min = 38.dp)
            .clip(RoundedCornerShape(19.dp))
            .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f))
            .border(
                width = 1.dp,
                color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.45f),
                shape = RoundedCornerShape(19.dp),
            )
            .padding(3.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        MatchStatusFilter.entries.forEach { status ->
            val label = when {
                status == MatchStatusFilter.LIVE && liveMatchCount > 0 -> "Live ($liveMatchCount)"
                else -> status.label
            }
            StatusPillOption(
                label = label,
                isSelected = activeFilter == status,
                isLive = status == MatchStatusFilter.LIVE,
                onClick = { onStatusFilterSelected(status) },
                modifier = if (fillWidth) Modifier.weight(1f) else Modifier,
            )
        }
    }
}

@Composable
private fun StatusPillOption(
    label: String,
    isSelected: Boolean,
    isLive: Boolean = false,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val pillColor = when {
        isSelected && isLive -> Color(0xFFEF4444)
        isSelected -> MaterialTheme.colorScheme.primary
        else -> Color.Transparent
    }
    val textColor = when {
        isSelected && isLive -> Color.White
        isSelected -> MaterialTheme.colorScheme.onPrimary
        else -> MaterialTheme.colorScheme.onSurfaceVariant
    }
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(15.dp))
            .background(pillColor)
            .clickable(onClick = onClick)
            .padding(horizontal = 8.dp, vertical = 6.dp),
        contentAlignment = Alignment.Center,
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
            if (isLive) {
                Box(modifier = Modifier.size(6.dp).clip(CircleShape).background(if (isSelected) Color.White else Color(0xFFEF4444)))
            }
            Text(label, fontSize = 11.sp, fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium, color = textColor, maxLines = 1, softWrap = false, textAlign = TextAlign.Center)
        }
    }
}
