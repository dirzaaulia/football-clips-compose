package com.dirzaaulia.footballclips.ui.components.player

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.SportsSoccer
import androidx.compose.material.icons.rounded.SwapHoriz
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.domain.model.MatchEvent

private val RED_CARD_ROSE = Color(0xFFFF2E4D)
private val YELLOW_CARD_AMBER = Color(0xFFF59E0B)
private val SUB_SKY_BLUE = Color(0xFF38BDF8)

@Composable
internal fun CentralSpineEventRow(
    event: MatchEvent,
    homeName: String,
    awayName: String,
    homeColor: Color,
    awayColor: Color,
    isLast: Boolean,
) {
    val isHome = event.side.equals("home", ignoreCase = true)
    val clubColor = if (isHome) homeColor else awayColor
    val clockText = event.clock?.ifBlank { "•" } ?: "•"

    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            modifier = Modifier.weight(1f).padding(end = 6.dp),
            contentAlignment = Alignment.CenterEnd,
        ) {
            if (isHome) {
                SpineBroadcastCard(event = event, clubColor = clubColor, teamName = homeName, isHome = true)
            }
        }

        SpineCenterAxis(clockText = clockText, clubColor = clubColor, isLast = isLast)

        Box(
            modifier = Modifier.weight(1f).padding(start = 6.dp),
            contentAlignment = Alignment.CenterStart,
        ) {
            if (!isHome) {
                SpineBroadcastCard(event = event, clubColor = clubColor, teamName = awayName, isHome = false)
            }
        }
    }
}

@Composable
private fun SpineCenterAxis(clockText: String, clubColor: Color, isLast: Boolean) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = Modifier.width(42.dp),
    ) {
        Box(
            modifier = Modifier.width(2.dp).height(12.dp)
                .background(MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f)),
        )
        Surface(
            shape = CircleShape,
            color = MaterialTheme.colorScheme.surfaceContainerHigh,
            border = BorderStroke(1.5.dp, clubColor),
            modifier = Modifier.size(34.dp),
        ) {
            Box(contentAlignment = Alignment.Center) {
                Text(
                    text = clockText,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Black,
                    color = clubColor,
                    textAlign = TextAlign.Center,
                )
            }
        }
        if (!isLast) {
            Box(
                modifier = Modifier.width(2.dp).height(12.dp)
                    .background(MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f)),
            )
        }
    }
}

private data class SpineEventKind(val isGoal: Boolean, val isRed: Boolean, val isYellow: Boolean, val isSub: Boolean)

private fun classifySpineEvent(event: MatchEvent): SpineEventKind {
    val evLabel = "${event.type.orEmpty()} ${event.typeText.orEmpty()}".lowercase()
    val isGoalKick = evLabel.contains("goal kick") || evLabel.contains("goalkeeper")
    val isRed = evLabel.contains("red-card") || evLabel.contains("red card")
    return SpineEventKind(
        isGoal = !isGoalKick && (event.scoringPlay || (evLabel.contains("goal") && !evLabel.contains("kick"))),
        isRed = isRed,
        isYellow = (evLabel.contains("yellow-card") || evLabel.contains("yellow card")) && !isRed,
        isSub = evLabel.contains("sub"),
    )
}

@Composable
private fun SpineBroadcastCard(event: MatchEvent, clubColor: Color, teamName: String, isHome: Boolean) {
    val kind = classifySpineEvent(event)
    Surface(
        shape = RoundedCornerShape(10.dp),
        color = MaterialTheme.colorScheme.surfaceContainer.copy(alpha = 0.95f),
        border = BorderStroke(1.dp, clubColor.copy(alpha = 0.55f)),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 6.dp),
            horizontalAlignment = if (isHome) Alignment.End else Alignment.Start,
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                if (!isHome) TimelineEventGlyph(kind.isGoal, kind.isRed, kind.isYellow, kind.isSub, clubColor)
                Text(
                    text = event.player.ifBlank { teamName },
                    style = MaterialTheme.typography.bodySmall,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onSurface,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                if (isHome) TimelineEventGlyph(kind.isGoal, kind.isRed, kind.isYellow, kind.isSub, clubColor)
            }
            TimelineEventSecondaryLine(kind.isGoal, kind.isSub, event.assist, clubColor)
        }
    }
}

@Composable
private fun TimelineEventGlyph(
    isGoal: Boolean,
    isRed: Boolean,
    isYellow: Boolean,
    isSub: Boolean,
    clubColor: Color,
) {
    when {
        isGoal -> Icon(
            imageVector = Icons.Rounded.SportsSoccer,
            contentDescription = "Goal",
            tint = clubColor,
            modifier = Modifier.size(14.dp),
        )
        isRed -> Box(
            modifier = Modifier
                .size(width = 8.dp, height = 11.dp)
                .background(RED_CARD_ROSE, RoundedCornerShape(2.dp))
                .semantics { contentDescription = "Red card" },
        )
        isYellow -> Box(
            modifier = Modifier
                .size(width = 8.dp, height = 11.dp)
                .background(YELLOW_CARD_AMBER, RoundedCornerShape(2.dp))
                .semantics { contentDescription = "Yellow card" },
        )
        isSub -> Icon(
            imageVector = Icons.Rounded.SwapHoriz,
            contentDescription = "Substitution",
            tint = SUB_SKY_BLUE,
            modifier = Modifier.size(14.dp),
        )
    }
}

@Composable
private fun TimelineEventSecondaryLine(
    isGoal: Boolean,
    isSub: Boolean,
    assist: String?,
    clubColor: Color,
) {
    if (assist.isNullOrBlank()) return
    when {
        isGoal -> Text(
            text = "Ast: $assist",
            style = MaterialTheme.typography.labelSmall,
            color = clubColor,
            fontSize = 11.sp,
            maxLines = 1,
        )
        isSub -> Text(
            text = "Out: $assist",
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            fontSize = 11.sp,
            maxLines = 1,
        )
    }
}
