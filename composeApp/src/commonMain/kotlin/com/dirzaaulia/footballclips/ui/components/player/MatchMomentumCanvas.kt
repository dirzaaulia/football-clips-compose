package com.dirzaaulia.footballclips.ui.components.player

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.data.model.remote.MomentumBinDto

@Composable
fun MatchMomentumCanvas(
    homeTeam: String,
    awayTeam: String,
    homeColor: Color = Color(0xFFDFFF00),
    awayColor: Color = Color(0xFF38BDF8),
    momentumBins: List<MomentumBinDto> = emptyList(),
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier.fillMaxWidth().clipMomentumContainer().padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        MomentumHeader(homeTeam = homeTeam, awayTeam = awayTeam, homeColor = homeColor, awayColor = awayColor)
        if (momentumBins.isNotEmpty()) {
            MomentumBarsChart(bins = momentumBins, homeColor = homeColor, awayColor = awayColor)
            MomentumTimeAxis()
        } else {
            Text(
                text = "Insufficient play-by-play events for live momentum curve.",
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
            text = "MATCH PRESSURE",
            style = MaterialTheme.typography.labelSmall,
            fontWeight = FontWeight.ExtraBold,
            fontSize = 10.sp,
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

@Composable
private fun MomentumBarsChart(
    bins: List<MomentumBinDto>,
    homeColor: Color,
    awayColor: Color,
) {
    Canvas(modifier = Modifier.fillMaxWidth().height(72.dp)) {
        val midY = size.height / 2f
        val barSlot = size.width / bins.size.coerceAtLeast(1)
        val barWidth = (barSlot * 0.72f).coerceAtLeast(2.dp.toPx())
        drawLine(color = Color.White.copy(alpha = 0.18f), start = Offset(0f, midY), end = Offset(size.width, midY), strokeWidth = 1f)

        bins.forEachIndexed { idx, bin ->
            val net = bin.net.toFloat().coerceIn(-1f, 1f)
            val left = idx * barSlot + (barSlot - barWidth) / 2f
            val h = (kotlin.math.abs(net) * midY * 0.88f).coerceAtLeast(2f)
            val top = if (net >= 0f) midY - h else midY
            drawRect(
                color = if (net >= 0f) homeColor else awayColor,
                topLeft = Offset(left, top),
                size = Size(barWidth, h),
            )
        }
    }
}

@Composable
private fun MomentumTimeAxis() {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        listOf("1'", "15'", "30'", "HT", "60'", "75'", "90'").forEach { tick ->
            Text(text = tick, style = MaterialTheme.typography.labelSmall, fontSize = 9.sp, color = Color(0xFF607D8B))
        }
    }
}
