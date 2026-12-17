package com.dirzaaulia.footballclips.ui.score.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val LETTER_GAP = 3.dp
private val DOT_SIZE = 6.dp
private val DOT_GAP = 2.dp
private const val WIN_ARGB = 0xFF34C759
private const val LOSS_ARGB = 0xFFFF3B30
private const val DRAW_ARGB = 0xFF8E8E93
private const val FORM_LENGTH = 5

internal fun parseFormOutcomes(form: String?): List<String> =
    form.orEmpty().replace(",", " ")
        .split(" ")
        .filter { it.isNotBlank() }
        .flatMap { token -> if (token.length > 1 && token.all { it in "WDLwdl" }) token.map { it.toString() } else listOf(token) }
        .map { it.uppercase().trim() }
        .filter { it in listOf("W", "D", "L") }
        .takeLast(FORM_LENGTH)

private fun outcomeColor(outcome: String): Color = when (outcome) {
    "W" -> Color(WIN_ARGB)
    "L" -> Color(LOSS_ARGB)
    else -> Color(DRAW_ARGB)
}

private fun outcomeWord(outcome: String): String = when (outcome) {
    "W" -> "win"
    "L" -> "loss"
    else -> "draw"
}

/** Last five results. Letter badges when they fit, otherwise plain colored dots so none is ever clipped. */
@Composable
fun FormBadges(form: String?, modifier: Modifier = Modifier) {
    val outcomes = parseFormOutcomes(form)
    if (outcomes.isEmpty()) return
    val badge = with(LocalDensity.current) { 16.sp.toDp() }
    val description = "Last results: " + outcomes.joinToString { outcomeWord(it) }
    BoxWithConstraints(modifier = modifier.clearAndSetSemantics { contentDescription = description }) {
        val fitsLetters = maxWidth >= badge * outcomes.size + LETTER_GAP * (outcomes.size - 1)
        if (fitsLetters) FormLetters(outcomes, badge) else FormDots(outcomes)
    }
}

@Composable
private fun FormLetters(outcomes: List<String>, size: Dp) {
    Row(horizontalArrangement = Arrangement.spacedBy(LETTER_GAP), verticalAlignment = Alignment.CenterVertically) {
        outcomes.forEach { outcome ->
            Box(
                modifier = Modifier.size(size).clip(CircleShape).background(outcomeColor(outcome)),
                contentAlignment = Alignment.Center,
            ) {
                Text(outcome, color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Black, lineHeight = 11.sp)
            }
        }
    }
}

@Composable
private fun FormDots(outcomes: List<String>) {
    Row(horizontalArrangement = Arrangement.spacedBy(DOT_GAP), verticalAlignment = Alignment.CenterVertically) {
        outcomes.forEach { outcome ->
            Box(modifier = Modifier.size(DOT_SIZE).clip(CircleShape).background(outcomeColor(outcome)))
        }
    }
}
