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
) {
    Row(
        modifier = modifier
            .then(if (fillWidth) Modifier.fillMaxWidth() else Modifier)
            .heightIn(min = 36.dp)
            .clip(RoundedCornerShape(18.dp))
            .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f))
            .border(
                width = 1.dp,
                color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.45f),
                shape = RoundedCornerShape(18.dp),
            )
            .padding(3.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        listOf(
            MatchStatusFilter.ALL to "All",
            MatchStatusFilter.FINISHED to "FT",
            MatchStatusFilter.UPCOMING to "Up",
        ).forEach { (status, label) ->
            StatusPillOption(
                label = label,
                isSelected = selectedStatusFilter == status && !isLiveOnlyActive,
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
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(15.dp))
            .background(
                if (isSelected) MaterialTheme.colorScheme.primary
                else Color.Transparent,
            )
            .clickable(onClick = onClick)
            .padding(horizontal = 9.dp, vertical = 5.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = label,
            fontSize = 11.sp,
            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
            color = if (isSelected) {
                MaterialTheme.colorScheme.onPrimary
            } else {
                MaterialTheme.colorScheme.onSurfaceVariant
            },
            maxLines = 1,
            softWrap = false,
            textAlign = TextAlign.Center,
        )
    }
}
