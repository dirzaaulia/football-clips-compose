package com.dirzaaulia.footballclips.ui.score.companion

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.unit.dp
import com.dirzaaulia.footballclips.data.model.remote.HeatmapPointDto
import com.dirzaaulia.footballclips.data.model.remote.ShotEventDto
import com.dirzaaulia.footballclips.domain.model.PitchPlay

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
    val stripes = 10
    val stripeW = w / stripes
    for (i in 0 until stripes) {
        drawRect(
            color = if (i % 2 == 0) Color(0xFF0C1110) else Color(0xFF101815),
            topLeft = Offset(i * stripeW, 0f),
            size = Size(stripeW + 0.5f, h),
        )
    }
    drawFifaPitchLines(w = w, h = h)
}

private fun DrawScope.drawFifaPitchLines(w: Float, h: Float) {
    val lineStroke = Stroke(width = 1.2.dp.toPx())
    val lineColor = Color.White.copy(alpha = 0.25f)
    val mx = w * 0.025f
    val my = h * 0.035f
    val pw = w - (mx * 2f)
    val ph = h - (my * 2f)
    drawRect(lineColor, Offset(mx, my), Size(pw, ph), style = lineStroke)
    drawLine(lineColor, Offset(w / 2f, my), Offset(w / 2f, h - my), strokeWidth = lineStroke.width)
    drawCircle(lineColor, ph * 0.135f, Offset(w / 2f, h / 2f), style = lineStroke)
    drawCircle(Color.White.copy(alpha = 0.7f), 2.dp.toPx(), Offset(w / 2f, h / 2f))
    drawPenaltyBoxesAndArcs(mx, my, pw, ph, lineColor, lineStroke)
    drawCornerArcs(mx, my, pw, ph, lineColor, lineStroke)
    drawGoalNets(mx, my, pw, ph)
}

private fun DrawScope.drawPenaltyBoxesAndArcs(
    mx: Float,
    my: Float,
    pw: Float,
    ph: Float,
    lineColor: Color,
    lineStroke: Stroke,
) {
    val boxW = pw * 0.157f
    val boxH = ph * 0.593f
    val boxTop = my + (ph - boxH) / 2f
    val sixW = pw * 0.052f
    val sixH = ph * 0.269f
    val sixTop = my + (ph - sixH) / 2f
    val rightX = mx + pw
    drawRect(lineColor, Offset(mx, boxTop), Size(boxW, boxH), style = lineStroke)
    drawRect(lineColor, Offset(rightX - boxW, boxTop), Size(boxW, boxH), style = lineStroke)
    drawRect(lineColor, Offset(mx, sixTop), Size(sixW, sixH), style = lineStroke)
    drawRect(lineColor, Offset(rightX - sixW, sixTop), Size(sixW, sixH), style = lineStroke)
    val spotOffset = pw * 0.105f
    val midY = my + ph / 2f
    val arcR = ph * 0.135f
    drawCircle(lineColor, 1.8.dp.toPx(), Offset(mx + spotOffset, midY))
    drawCircle(lineColor, 1.8.dp.toPx(), Offset(rightX - spotOffset, midY))
    drawArc(lineColor, -53f, 106f, false, Offset(mx + spotOffset - arcR, midY - arcR), Size(arcR * 2f, arcR * 2f), style = lineStroke)
    drawArc(lineColor, 127f, 106f, false, Offset(rightX - spotOffset - arcR, midY - arcR), Size(arcR * 2f, arcR * 2f), style = lineStroke)
}

private fun DrawScope.drawCornerArcs(mx: Float, my: Float, pw: Float, ph: Float, lineColor: Color, lineStroke: Stroke) {
    val cr = ph * 0.025f
    val s = Size(cr * 2f, cr * 2f)
    drawArc(lineColor, 0f, 90f, false, Offset(mx - cr, my - cr), s, style = lineStroke)
    drawArc(lineColor, 90f, 90f, false, Offset(mx + pw - cr, my - cr), s, style = lineStroke)
    drawArc(lineColor, 180f, 90f, false, Offset(mx + pw - cr, my + ph - cr), s, style = lineStroke)
    drawArc(lineColor, 270f, 90f, false, Offset(mx - cr, my + ph - cr), s, style = lineStroke)
}

private fun DrawScope.drawGoalNets(mx: Float, my: Float, pw: Float, ph: Float) {
    val netH = ph * 0.108f
    val netTop = my + (ph - netH) / 2f
    val netW = mx * 0.72f
    val netStroke = Stroke(width = 1.dp.toPx())
    val netColor = Color.White.copy(alpha = 0.28f)
    drawRect(netColor, Offset(mx - netW, netTop), Size(netW, netH), style = netStroke)
    drawRect(netColor, Offset(mx + pw, netTop), Size(netW, netH), style = netStroke)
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
        val sx = (p.xPercent ?: 50f).coerceIn(3f, 97f) / 100f * size.width
        val sy = (p.yPercent ?: 50f).coerceIn(4f, 96f) / 100f * size.height
        val defaultTx = if (p.side.equals("away", true)) 2.5f else 97.5f
        val tx = (p.targetXPercent ?: defaultTx).coerceIn(2f, 98f) / 100f * size.width
        val ty = (p.targetYPercent ?: 50f).coerceIn(18f, 82f) / 100f * size.height
        val col = if (p.isGoal) Color(0xFFDFFF00) else if (p.side.equals("away", true)) aColor else hColor
        drawShotGlyph(sx, sy, tx, ty, col, if (p.isGoal) 6.5f else 4.5f, p.id == selected?.id)
    }
}

private fun DrawScope.drawTacticalShotEvents(shots: List<ShotEventDto>, selectedId: String?) {
    for (shot in shots) {
        val sx = (shot.x.toFloat().coerceIn(3f, 97f) / 100f) * size.width
        val sy = (shot.y.toFloat().coerceIn(4f, 96f) / 100f) * size.height
        val tx = ((shot.targetX ?: if (shot.side.equals("away", true)) 2.5 else 97.5).toFloat().coerceIn(2f, 98f) / 100f) * size.width
        val ty = ((shot.targetY ?: 50.0).toFloat().coerceIn(18f, 82f) / 100f) * size.height
        val col = when {
            shot.isGoal -> Color(0xFFDFFF00)
            shot.isOnTarget -> Color(0xFF38BDF8)
            shot.outcome.contains("block", ignoreCase = true) -> Color(0xFFF59E0B)
            else -> Color(0xFFFF2E4D)
        }
        val radius = (4.5f + (shot.xg.toFloat() * 11f)).coerceIn(4.5f, 13.5f)
        drawShotGlyph(sx, sy, tx, ty, col, radius, shot.id == selectedId)
    }
}

private fun DrawScope.drawShotGlyph(sx: Float, sy: Float, tx: Float, ty: Float, color: Color, radiusDp: Float, selected: Boolean) {
    drawLine(color.copy(alpha = if (selected) 0.95f else 0.4f), Offset(sx, sy), Offset(tx, ty), if (selected) 2.2.dp.toPx() else 1.1.dp.toPx(), pathEffect = SHOT_RAY_DASH_EFFECT)
    val r = radiusDp.dp.toPx()
    drawCircle(color.copy(alpha = if (selected) 0.36f else 0.22f), r * 1.48f, Offset(sx, sy))
    drawCircle(color, r, Offset(sx, sy))
    drawCircle(Color(0xFF0B0C10), r, Offset(sx, sy), style = Stroke(width = 1.dp.toPx()))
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
    drawSmoothGaussianHeatmap(points = points)
}

private fun DrawScope.drawSmoothGaussianHeatmap(points: List<Triple<Float, Float, Float>>) {
    val mx = size.width * 0.025f
    val my = size.height * 0.035f
    val pw = size.width - mx * 2f
    val ph = size.height - my * 2f
    clipRect(left = mx, top = my, right = mx + pw, bottom = my + ph) {
        val baseRadius = size.minDimension * 0.22f
        points.forEach { (px, py, weight) ->
            val cx = mx + (px / 100f) * pw
            val cy = my + (py / 100f) * ph
            val r = baseRadius * (0.78f + weight.coerceIn(0.2f, 1.3f) * 0.36f)
            val alpha = (0.14f + weight.coerceIn(0.2f, 1.2f) * 0.14f).coerceAtMost(0.34f)
            val brush = Brush.radialGradient(
                0.0f to Color(0xFFEF4444).copy(alpha = alpha),
                0.38f to Color(0xFFF59E0B).copy(alpha = alpha * 0.72f),
                0.72f to Color(0xFF10B981).copy(alpha = alpha * 0.38f),
                1.0f to Color.Transparent,
                center = Offset(cx, cy),
                radius = r,
            )
            drawCircle(brush = brush, radius = r, center = Offset(cx, cy))
        }
    }
}

