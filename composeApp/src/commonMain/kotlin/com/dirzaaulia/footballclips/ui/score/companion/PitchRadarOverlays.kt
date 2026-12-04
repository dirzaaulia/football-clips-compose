package com.dirzaaulia.footballclips.ui.score.companion

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.dp
import com.dirzaaulia.footballclips.data.model.remote.HeatmapPointDto
import com.dirzaaulia.footballclips.data.model.remote.ShotEventDto
import com.dirzaaulia.footballclips.domain.model.PitchPlay

private val ZONE14_DASH_EFFECT = PathEffect.dashPathEffect(floatArrayOf(8f, 6f))
private val SHOT_RAY_DASH_EFFECT = PathEffect.dashPathEffect(floatArrayOf(7f, 5f))

internal fun resolveMarkerColor(play: PitchPlay): Color = when {
    play.isGoal -> Color(0xFFDFFF00)
    play.isShot -> Color(0xFF38BDF8)
    play.isCard -> Color(0xFFF59E0B)
    play.isCorner -> Color(0xFFA855F7)
    play.isSub -> Color(0xFF38BDF8)
    else -> Color(0xFF94A3B8)
}

internal fun DrawScope.drawFmPitchMarkings() {
    val w = size.width
    val h = size.height
    val stripes = 9
    val stripeW = w / stripes
    for (i in 0 until stripes) {
        drawRect(
            color = if (i % 2 == 0) Color(0xFF0B0C10) else Color(0xFF111318),
            topLeft = Offset(i * stripeW, 0f),
            size = Size(stripeW, h),
        )
    }
    drawPitchLinesAndZone14(w = w, h = h)
}

private fun DrawScope.drawPitchLinesAndZone14(w: Float, h: Float) {
    val lineStroke = Stroke(width = 1.2.dp.toPx())
    val lineColor = Color.White.copy(alpha = 0.22f)
    val marginX = w * 0.02f
    val marginY = h * 0.03f
    val pitchW = w - (marginX * 2f)
    val pitchH = h - (marginY * 2f)

    drawRect(color = lineColor, topLeft = Offset(marginX, marginY), size = Size(pitchW, pitchH), style = lineStroke)
    drawLine(color = lineColor, start = Offset(w / 2f, marginY), end = Offset(w / 2f, h - marginY), strokeWidth = lineStroke.width)
    drawCircle(color = lineColor, radius = h * 0.14f, center = Offset(w / 2f, h / 2f), style = lineStroke)
    drawCircle(color = Color.White.copy(alpha = 0.7f), radius = 2.dp.toPx(), center = Offset(w / 2f, h / 2f))

    val boxW = pitchW * 0.16f
    val boxH = pitchH * 0.58f
    val boxTop = marginY + (pitchH - boxH) / 2f
    drawRect(color = lineColor, topLeft = Offset(marginX, boxTop), size = Size(boxW, boxH), style = lineStroke)
    drawRect(color = lineColor, topLeft = Offset(w - marginX - boxW, boxTop), size = Size(boxW, boxH), style = lineStroke)

    val z14Top = marginY + pitchH * 0.34f
    val z14H = pitchH * 0.32f
    val z14Left = w - marginX - boxW - (pitchW * 0.165f)
    val z14W = pitchW * 0.165f
    drawRect(color = Color(0xFFDFFF00).copy(alpha = 0.04f), topLeft = Offset(z14Left, z14Top), size = Size(z14W, z14H))
    drawRect(
        color = Color(0xFFDFFF00).copy(alpha = 0.32f),
        topLeft = Offset(z14Left, z14Top),
        size = Size(z14W, z14H),
        style = Stroke(width = 1.dp.toPx(), pathEffect = ZONE14_DASH_EFFECT),
    )
}

internal fun DrawScope.drawShotMap(
    plays: List<PitchPlay>,
    selected: PitchPlay?,
    homeColor: Color? = null,
    awayColor: Color? = null,
    tacticsShots: List<ShotEventDto> = emptyList(),
    selectedShotId: String? = null,
) {
    if (tacticsShots.isNotEmpty()) {
        drawTacticalShotEvents(shots = tacticsShots, selectedId = selectedShotId ?: selected?.id)
        return
    }
    val hColor = homeColor ?: Color(0xFFDFFF00)
    val aColor = awayColor ?: Color(0xFF38BDF8)
    for (p in plays.filter { it.isShot || it.isGoal }) {
        val sx = (p.xPercent ?: 50f).coerceIn(4f, 96f) / 100f * size.width
        val sy = (p.yPercent ?: 50f).coerceIn(5f, 95f) / 100f * size.height
        val tx = (p.targetXPercent ?: if (sx > size.width / 2f) 97f else 3f).coerceIn(3f, 97f) / 100f * size.width
        val ty = (p.targetYPercent ?: 50f).coerceIn(16f, 84f) / 100f * size.height
        val col = if (p.isGoal) Color(0xFFDFFF00) else if (sx < size.width / 2f) hColor else aColor
        drawShotGlyph(sx = sx, sy = sy, tx = tx, ty = ty, color = col, radiusDp = if (p.isGoal) 6f else 4f, selected = p.id == selected?.id)
    }
}

private fun DrawScope.drawTacticalShotEvents(shots: List<ShotEventDto>, selectedId: String?) {
    for (shot in shots) {
        val sx = (shot.x.toFloat().coerceIn(3f, 97f) / 100f) * size.width
        val sy = (shot.y.toFloat().coerceIn(4f, 96f) / 100f) * size.height
        val tx = ((shot.targetX ?: if (shot.side == "home") 98.0 else 2.0).toFloat().coerceIn(2f, 98f) / 100f) * size.width
        val ty = ((shot.targetY ?: 50.0).toFloat().coerceIn(18f, 82f) / 100f) * size.height
        val col = when {
            shot.isGoal -> Color(0xFFDFFF00)
            shot.isOnTarget -> Color(0xFF38BDF8)
            shot.outcome.contains("block", ignoreCase = true) -> Color(0xFFF59E0B)
            else -> Color(0xFFFF2E4D)
        }
        val radius = (4.5f + (shot.xg.toFloat() * 10f)).coerceIn(4.5f, 10.5f)
        drawShotGlyph(sx = sx, sy = sy, tx = tx, ty = ty, color = col, radiusDp = radius, selected = shot.id == selectedId)
    }
}

private fun DrawScope.drawShotGlyph(
    sx: Float,
    sy: Float,
    tx: Float,
    ty: Float,
    color: Color,
    radiusDp: Float,
    selected: Boolean,
) {
    drawLine(
        color = color.copy(alpha = if (selected) 0.95f else 0.42f),
        start = Offset(sx, sy),
        end = Offset(tx, ty),
        strokeWidth = if (selected) 2.dp.toPx() else 1.1.dp.toPx(),
        pathEffect = SHOT_RAY_DASH_EFFECT,
    )
    val r = radiusDp.dp.toPx()
    drawCircle(color = color.copy(alpha = 0.25f), radius = r * 1.45f, center = Offset(sx, sy))
    drawCircle(color = color, radius = r, center = Offset(sx, sy))
    drawCircle(color = Color(0xFF0B0C10), radius = r, center = Offset(sx, sy), style = Stroke(width = 1.dp.toPx()))
}

internal fun DrawScope.drawHeatmap(
    plays: List<PitchPlay>,
    homeColor: Color? = null,
    awayColor: Color? = null,
    heatmapPoints: List<HeatmapPointDto> = emptyList(),
) {
    val points = if (heatmapPoints.isNotEmpty()) {
        heatmapPoints.map { Triple(it.x.toFloat().coerceIn(2f, 98f), it.y.toFloat().coerceIn(3f, 97f), it.weight.toFloat().coerceAtLeast(0.3f)) }
    } else {
        plays.mapNotNull { p ->
            val px = p.xPercent ?: return@mapNotNull null
            val py = p.yPercent ?: return@mapNotNull null
            Triple(px.coerceIn(2f, 98f), py.coerceIn(3f, 97f), if (p.isGoal) 1.0f else 0.6f)
        }
    }
    if (points.isEmpty()) return
    drawThermalDensityGrid(points = points)
}

private fun DrawScope.drawThermalDensityGrid(points: List<Triple<Float, Float, Float>>) {
    val cols = 12
    val rows = 8
    val grid = Array(cols) { FloatArray(rows) }
    var maxVal = 0.001f
    for (c in 0 until cols) {
        val cxPct = (c + 0.5f) * (100f / cols)
        for (r in 0 until rows) {
            val cyPct = (r + 0.5f) * (100f / rows)
            var sum = 0f
            for ((px, py, w) in points) {
                val dx = (cxPct - px) / 14f
                val dy = (cyPct - py) / 16f
                val d2 = dx * dx + dy * dy
                if (d2 < 3.5f) sum += w / (1f + d2 * 1.4f)
            }
            grid[c][r] = sum
            if (sum > maxVal) maxVal = sum
        }
    }
    val marginX = size.width * 0.02f
    val marginY = size.height * 0.03f
    val cellW = (size.width - marginX * 2f) / cols
    val cellH = (size.height - marginY * 2f) / rows
    for (c in 0 until cols) {
        for (r in 0 until rows) {
            val norm = (grid[c][r] / maxVal).coerceIn(0f, 1f)
            if (norm < 0.14f) continue
            val col = resolveThermalColor(norm)
            val left = marginX + c * cellW
            val top = marginY + r * cellH
            drawRect(color = col.copy(alpha = 0.16f + norm * 0.46f), topLeft = Offset(left, top), size = Size(cellW + 1f, cellH + 1f))
        }
    }
}

private fun resolveThermalColor(norm: Float): Color = when {
    norm >= 0.72f -> Color(0xFFEF4444)
    norm >= 0.42f -> Color(0xFFF59E0B)
    else -> Color(0xFF10B981)
}
