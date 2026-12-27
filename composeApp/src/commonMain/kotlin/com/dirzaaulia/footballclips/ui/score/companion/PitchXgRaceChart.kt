package com.dirzaaulia.footballclips.ui.score.companion

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.data.model.remote.MatchTacticsDto
import com.dirzaaulia.footballclips.data.model.remote.XGRacePointDto

@Composable
internal fun PitchXgRaceChart(
    tactics: MatchTacticsDto,
    homeColor: Color,
    awayColor: Color,
    modifier: Modifier = Modifier,
) {
    val points = remember(tactics.xgRace, tactics.shotMap) { buildEffectiveXgRace(tactics) }
    if (points.size < 2) return
    val maxMinute = points.maxOf { it.minute }.coerceAtLeast(90)
    val maxXg = points.maxOf { maxOf(it.homeXg, it.awayXg) }.coerceAtLeast(0.5) * 1.12
    val last = points.last()
    val goalMinutes = remember(tactics.shotMap) {
        tactics.shotMap.filter { it.isGoal }.map { it.minute to (it.side.equals("away", true)) }
    }
    Surface(
        shape = RoundedCornerShape(10.dp),
        color = Color(0xFF0A0A0C),
        border = BorderStroke(1.dp, Color.White.copy(alpha = 0.08f)),
        modifier = modifier.fillMaxWidth().semantics {
            contentDescription = "Cumulative estimated xG race: ${formatOneDecimal(last.homeXg)} to ${formatOneDecimal(last.awayXg)}"
        },
    ) {
        Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            XgRaceHeader(last.homeXg, last.awayXg, homeColor, awayColor, tactics.xgSummary.isEstimated)
            Canvas(modifier = Modifier.fillMaxWidth().height(92.dp)) {
                drawXgRaceGrid(maxXg, maxMinute)
                drawXgStepLine(points, { it.homeXg }, maxMinute, maxXg, homeColor)
                drawXgStepLine(points, { it.awayXg }, maxMinute, maxXg, awayColor)
                drawXgGoalDots(points, goalMinutes, maxMinute, maxXg, homeColor, awayColor)
            }
            XgRaceAxis(maxMinute)
        }
    }
}

private fun buildEffectiveXgRace(tactics: MatchTacticsDto): List<XGRacePointDto> {
    if (tactics.xgRace.size >= 2) return tactics.xgRace.sortedBy { it.minute }
    if (tactics.shotMap.isEmpty()) return emptyList()
    var h = 0.0
    var a = 0.0
    val out = mutableListOf(XGRacePointDto(minute = 0, homeXg = 0.0, awayXg = 0.0))
    tactics.shotMap.sortedBy { it.minute }.forEach { shot ->
        if (shot.side.equals("away", true)) a += shot.xg else h += shot.xg
        out.add(XGRacePointDto(minute = shot.minute, homeXg = h, awayXg = a))
    }
    val endMin = maxOf(90, out.last().minute)
    if (out.last().minute < endMin) out.add(XGRacePointDto(minute = endMin, homeXg = h, awayXg = a))
    return out
}

@Composable
private fun XgRaceHeader(homeXg: Double, awayXg: Double, homeColor: Color, awayColor: Color, isEstimated: Boolean) {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
        Text(
            text = if (isEstimated) "CUMULATIVE EST. xG" else "CUMULATIVE xG",
            color = Color(0xFF94A3B8),
            fontSize = 11.sp,
            fontWeight = FontWeight.Black,
            letterSpacing = 0.5.sp,
        )
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
            Text(formatOneDecimal(homeXg), color = homeColor, fontSize = 11.sp, fontWeight = FontWeight.Black)
            Text("-", color = Color(0xFF64748B), fontSize = 11.sp)
            Text(formatOneDecimal(awayXg), color = awayColor, fontSize = 11.sp, fontWeight = FontWeight.Black)
        }
    }
}

private fun DrawScope.drawXgRaceGrid(maxXg: Double, maxMinute: Int) {
    val gridColor = Color.White.copy(alpha = 0.08f)
    listOf(0.25f, 0.5f, 0.75f, 1f).forEach { frac ->
        val y = size.height * (1f - frac)
        drawLine(gridColor, Offset(0f, y), Offset(size.width, y), strokeWidth = 1f)
    }
    val htX = (45f / maxMinute.toFloat()) * size.width
    drawLine(Color.White.copy(alpha = 0.14f), Offset(htX, 0f), Offset(htX, size.height), strokeWidth = 1f)
}

private fun DrawScope.drawXgStepLine(
    points: List<XGRacePointDto>,
    valueSelector: (XGRacePointDto) -> Double,
    maxMinute: Int,
    maxXg: Double,
    color: Color,
) {
    val path = Path()
    points.forEachIndexed { idx, pt ->
        val x = (pt.minute.toFloat() / maxMinute.toFloat()).coerceIn(0f, 1f) * size.width
        val y = (1f - (valueSelector(pt) / maxXg).toFloat().coerceIn(0f, 1f)) * size.height
        if (idx == 0) {
            path.moveTo(x, y)
        } else {
            val prevY = (1f - (valueSelector(points[idx - 1]) / maxXg).toFloat().coerceIn(0f, 1f)) * size.height
            path.lineTo(x, prevY)
            path.lineTo(x, y)
        }
    }
    drawPath(path = path, color = color, style = Stroke(width = 2.dp.toPx(), cap = StrokeCap.Round))
}

private fun DrawScope.drawXgGoalDots(
    points: List<XGRacePointDto>,
    goals: List<Pair<Int, Boolean>>,
    maxMinute: Int,
    maxXg: Double,
    homeColor: Color,
    awayColor: Color,
) {
    goals.forEach { (min, isAway) ->
        val matchPt = points.lastOrNull { it.minute <= min } ?: return@forEach
        val x = (min.toFloat() / maxMinute.toFloat()).coerceIn(0f, 1f) * size.width
        val xgVal = if (isAway) matchPt.awayXg else matchPt.homeXg
        val y = (1f - (xgVal / maxXg).toFloat().coerceIn(0f, 1f)) * size.height
        val col = if (isAway) awayColor else homeColor
        drawCircle(color = Color(0xFF0A0A0C), radius = 4.5.dp.toPx(), center = Offset(x, y))
        drawCircle(color = col, radius = 3.2.dp.toPx(), center = Offset(x, y))
    }
}

@Composable
private fun XgRaceAxis(maxMinute: Int) {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text("0'", color = Color(0xFF64748B), fontSize = 11.sp)
        Text("HT", color = Color(0xFF64748B), fontSize = 11.sp)
        Text("${maxMinute}'", color = Color(0xFF64748B), fontSize = 11.sp)
    }
}
