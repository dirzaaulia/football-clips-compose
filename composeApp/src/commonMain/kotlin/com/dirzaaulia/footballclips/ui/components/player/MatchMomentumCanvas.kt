package com.dirzaaulia.footballclips.ui.components.player

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.data.model.remote.MomentumBinDto
import kotlin.math.abs
import kotlin.math.roundToInt

@Composable
fun MatchMomentumCanvas(
    homeTeam: String,
    awayTeam: String,
    homeColor: Color = Color(0xFFDFFF00),
    awayColor: Color = Color(0xFF38BDF8),
    momentumBins: List<MomentumBinDto> = emptyList(),
    selectedMinute: Int? = null,
    onMinuteSelected: ((Int) -> Unit)? = null,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier.fillMaxWidth().clipMomentumContainer().padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        MomentumHeader(
            homeTeam = homeTeam,
            awayTeam = awayTeam,
            homeColor = homeColor,
            awayColor = awayColor,
            selectedMinute = selectedMinute,
        )
        if (momentumBins.isNotEmpty()) {
            MomentumBarsChart(
                bins = momentumBins,
                homeColor = homeColor,
                awayColor = awayColor,
                selectedMinute = selectedMinute,
                onMinuteSelected = onMinuteSelected,
            )
            MomentumTimeAxis(maxMinute = (momentumBins.maxOfOrNull { it.minute } ?: 90).coerceAtLeast(90))
        } else {
            Text(
                text = "Not enough match events to draw a pressure chart yet.",
                color = Color(0xFF94A3B8),
                fontSize = 11.sp,
                textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth().padding(vertical = 14.dp),
            )
        }
    }
}

private fun Modifier.clipMomentumContainer(): Modifier = this
    .background(color = Color(0xFF0A0A0C), shape = RoundedCornerShape(12.dp))
    .border(width = 1.dp, color = Color.White.copy(alpha = 0.1f), shape = RoundedCornerShape(12.dp))

@Composable
private fun MomentumHeader(
    homeTeam: String,
    awayTeam: String,
    homeColor: Color,
    awayColor: Color,
    selectedMinute: Int?,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = homeTeam,
            style = MaterialTheme.typography.labelMedium,
            fontWeight = FontWeight.Bold,
            color = homeColor,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f, fill = false),
        )
        Spacer(modifier = Modifier.width(8.dp))
        Text(
            text = if (selectedMinute != null && selectedMinute < 120) "MOMENTUM ${selectedMinute}'" else "MATCH PRESSURE",
            style = MaterialTheme.typography.labelSmall,
            fontWeight = FontWeight.ExtraBold,
            fontSize = 11.sp,
            letterSpacing = 0.8.sp,
            color = Color(0xFF90A4AE),
        )
        Spacer(modifier = Modifier.width(8.dp))
        Text(
            text = awayTeam,
            style = MaterialTheme.typography.labelMedium,
            fontWeight = FontWeight.Bold,
            color = awayColor,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f, fill = false),
        )
    }
}

private fun buildMomentumGestureModifier(
    bins: List<MomentumBinDto>,
    onMinuteSelected: ((Int) -> Unit)?,
): Modifier {
    if (onMinuteSelected == null) return Modifier
    return Modifier
        .pointerInput(bins) {
            detectTapGestures { offset ->
                mapXToMomentumMinute(offset.x, size.width.toFloat(), bins)?.let(onMinuteSelected)
            }
        }
        .pointerInput(bins) {
            detectHorizontalDragGestures { change, _ ->
                mapXToMomentumMinute(change.position.x, size.width.toFloat(), bins)?.let(onMinuteSelected)
            }
        }
}

@Composable
private fun MomentumBarsChart(
    bins: List<MomentumBinDto>,
    homeColor: Color,
    awayColor: Color,
    selectedMinute: Int?,
    onMinuteSelected: ((Int) -> Unit)?,
) {
    val gestureModifier = buildMomentumGestureModifier(bins, onMinuteSelected)
    Canvas(modifier = Modifier.fillMaxWidth().height(76.dp).then(gestureModifier)) {
        val midY = size.height / 2f
        val barSlot = size.width / bins.size.coerceAtLeast(1)
        val barWidth = (barSlot * 0.72f).coerceAtLeast(2.dp.toPx())
        drawLine(color = Color.White.copy(alpha = 0.18f), start = Offset(0f, midY), end = Offset(size.width, midY), strokeWidth = 1f)
        bins.forEachIndexed { idx, bin ->
            val net = bin.net.toFloat().coerceIn(-1f, 1f)
            val left = idx * barSlot + (barSlot - barWidth) / 2f
            val h = (abs(net) * midY * 0.88f).coerceAtLeast(if (net == 0f) 2f else 3f)
            val top = when {
                net > 0f -> midY - h
                net < 0f -> midY
                else -> midY - 1f
            }
            val isHighlighted = selectedMinute != null && abs(bin.minute - selectedMinute) <= 2
            val barColor = when {
                net == 0f -> Color(0xFF334155)
                isHighlighted -> Color.White
                net > 0f -> homeColor
                else -> awayColor
            }
            drawRect(color = barColor, topLeft = Offset(left, top), size = Size(barWidth, h))
        }
    }
}

private fun mapXToMomentumMinute(
    tapX: Float,
    width: Float,
    bins: List<MomentumBinDto>,
): Int? {
    if (bins.isEmpty() || width <= 0f) return null
    val idx = ((tapX / width) * bins.size).roundToInt().coerceIn(0, bins.lastIndex)
    return bins[idx].minute.coerceIn(0, 125)
}

@Composable
private fun MomentumTimeAxis(maxMinute: Int) {
    val endLabel = if (maxMinute > 95) "120'" else "90'"
    val ticks = if (maxMinute > 95) listOf("1'", "30'", "HT", "75'", "90'", "ET", endLabel) else listOf("1'", "15'", "30'", "HT", "60'", "75'", endLabel)
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        ticks.forEach { tick ->
            Text(text = tick, style = MaterialTheme.typography.labelSmall, fontSize = 11.sp, color = Color(0xFF94A3B8))
        }
    }
}
