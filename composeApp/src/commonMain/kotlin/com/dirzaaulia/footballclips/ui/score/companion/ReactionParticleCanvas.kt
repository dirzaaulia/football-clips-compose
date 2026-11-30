package com.dirzaaulia.footballclips.ui.score.companion

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Bolt
import androidx.compose.material.icons.rounded.LocalFireDepartment
import androidx.compose.material.icons.rounded.SportsSoccer
import androidx.compose.material.icons.rounded.ThumbUp
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import kotlin.math.sin
import kotlin.random.Random

private data class ReactionOption(
    val key: String,
    val label: String,
    val color: Color,
    val icon: ImageVector? = null,
)

private val REACTION_OPTIONS = listOf(
    ReactionOption("goal", "Goal Reaction", Color(0xFFDFFF00), Icons.Rounded.SportsSoccer),
    ReactionOption("fire", "Hype Reaction", Color(0xFFF97316), Icons.Rounded.LocalFireDepartment),
    ReactionOption("applause", "Applause Reaction", Color(0xFF38BDF8), Icons.Rounded.ThumbUp),
    ReactionOption("shock", "Shock Reaction", Color(0xFFA855F7), Icons.Rounded.Bolt),
    ReactionOption("yellow_card", "Card Reaction", Color(0xFFF59E0B), null),
)

data class LiveParticle(
    val id: Long = Random.nextLong(),
    val reactionKey: String,
    val color: Color,
    val startXRatio: Float,
    val birthTimeNanos: Long,
    val durationMillis: Long = 1800L,
    val wiggleFreq: Float = 0.005f,
    val wiggleAmp: Float = 25f,
)

@Composable
fun MatchReactionOverlay(
    modifier: Modifier = Modifier,
    onReactionSent: (String) -> Unit = {},
) {
    val particles = remember { mutableStateListOf<LiveParticle>() }
    var currentFrameNanos by remember { mutableStateOf(0L) }
    val haptic = LocalHapticFeedback.current

    LaunchedEffect(Unit) {
        while (true) {
            withFrameNanos { nowNanos ->
                currentFrameNanos = nowNanos
                val expired = particles.filter { (nowNanos - it.birthTimeNanos) / 1_000_000L > it.durationMillis }
                if (expired.isNotEmpty()) particles.removeAll(expired)
            }
        }
    }

    Box(modifier = modifier.fillMaxSize()) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val nowNanos = currentFrameNanos
            for (p in particles) {
                val ageMs = (nowNanos - p.birthTimeNanos) / 1_000_000L
                val progress = (ageMs.toFloat() / p.durationMillis).coerceIn(0f, 1f)
                val alpha = (1f - progress).coerceIn(0f, 1f)
                val y = size.height * 0.9f - (progress * size.height * 0.7f)
                val x = (p.startXRatio * size.width) +
                    (sin(ageMs * p.wiggleFreq.toDouble()).toFloat() * p.wiggleAmp)
                drawCircle(color = p.color.copy(alpha = alpha * 0.35f), radius = 16.dp.toPx(), center = Offset(x, y))
                drawCircle(color = p.color.copy(alpha = alpha), radius = 7.dp.toPx(), center = Offset(x, y))
            }
        }

        ReactionDock(
            modifier = Modifier.align(Alignment.BottomEnd).padding(16.dp),
            onReactionTap = { option ->
                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                particles.add(
                    LiveParticle(
                        reactionKey = option.key,
                        color = option.color,
                        startXRatio = 0.8f + Random.nextFloat() * 0.12f,
                        birthTimeNanos = currentFrameNanos,
                    ),
                )
                onReactionSent(option.key)
            },
        )
    }
}

@Composable
private fun ReactionDock(
    modifier: Modifier = Modifier,
    onReactionTap: (ReactionOption) -> Unit,
) {
    Row(
        modifier = modifier
            .background(Color(0xFF0F172A).copy(alpha = 0.88f), RoundedCornerShape(24.dp))
            .padding(horizontal = 10.dp, vertical = 6.dp),
        horizontalArrangement = Arrangement.spacedBy(4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        REACTION_OPTIONS.forEach { option ->
            Box(
                modifier = Modifier
                    .size(48.dp)
                    .clip(CircleShape)
                    .clickable(role = Role.Button, onClickLabel = option.label) { onReactionTap(option) },
                contentAlignment = Alignment.Center,
            ) {
                if (option.icon != null) {
                    Icon(
                        imageVector = option.icon,
                        contentDescription = option.label,
                        tint = option.color,
                        modifier = Modifier.size(20.dp),
                    )
                } else {
                    Box(
                        modifier = Modifier
                            .size(width = 12.dp, height = 16.dp)
                            .background(option.color, RoundedCornerShape(2.dp)),
                    )
                }
            }
        }
    }
}
