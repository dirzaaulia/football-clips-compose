package com.dirzaaulia.footballclips.ui.components.player

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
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
import androidx.compose.ui.unit.dp
import com.dirzaaulia.footballclips.domain.model.MatchEvent

private fun filterKeyTimelineEvents(events: List<MatchEvent>): List<MatchEvent> =
    events.filter { event ->
        val type = (event.type ?: "").lowercase()
        val text = event.text.lowercase()
        val isGoalKick = type.contains("goal kick") || text.contains("goal kick") || type.contains("goalkeeper")
        !isGoalKick && (event.scoringPlay || (type.contains("goal") && !type.contains("kick")) ||
            type.contains("card") || type.contains("sub") || type.contains("penalty") ||
            text.contains("red card") || text.contains("yellow card"))
    }

@Composable
fun MatchEventsTimeline(
    events: List<MatchEvent>?,
    homeName: String,
    awayName: String,
    homeColor: Color? = null,
    awayColor: Color? = null,
    isSpoilerFree: Boolean = false,
    isLive: Boolean = false,
    modifier: Modifier = Modifier,
) {
    if (events.isNullOrEmpty()) {
        TimelineEmptyState("No key match events recorded yet.", modifier)
        return
    }
    var isRevealed by remember { mutableStateOf(!isSpoilerFree) }
    val filteredEvents = remember(events) { filterKeyTimelineEvents(events) }
    if (filteredEvents.isEmpty()) {
        TimelineEmptyState("No goals or cards recorded for this match.", modifier)
        return
    }
    if (isSpoilerFree && !isRevealed && !isLive) {
        MatchSpoilerNoticeCard(onRevealClick = { isRevealed = true }, modifier = modifier)
        return
    }
    val effectiveHomeColor = homeColor ?: Color(0xFF7098F8)
    val effectiveAwayColor = awayColor ?: Color(0xFF4FC3F7)
    Column(
        modifier = modifier.fillMaxWidth().padding(vertical = 8.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        TimelineMilestoneBadge("0' • Kickoff")
        filteredEvents.forEachIndexed { idx, event ->
            CentralSpineEventRow(
                event = event,
                homeName = homeName,
                awayName = awayName,
                homeColor = effectiveHomeColor,
                awayColor = effectiveAwayColor,
                isLast = idx == filteredEvents.lastIndex,
            )
        }
        TimelineMilestoneBadge(if (isLive) "LIVE IN PLAY" else "Full Time")
    }
}

@Composable
private fun TimelineMilestoneBadge(text: String) {
    Surface(
        shape = RoundedCornerShape(12.dp),
        color = MaterialTheme.colorScheme.surfaceContainerHigh,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.4f)),
        modifier = Modifier.padding(vertical = 4.dp),
    ) {
        Text(
            text = text,
            style = MaterialTheme.typography.labelSmall,
            fontWeight = FontWeight.Black,
            color = MaterialTheme.colorScheme.primary,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 3.dp),
        )
    }
}

@Composable
private fun TimelineEmptyState(message: String, modifier: Modifier = Modifier) {
    Box(
        modifier = modifier.fillMaxWidth().padding(vertical = 24.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = message,
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}
