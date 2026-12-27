package com.dirzaaulia.footballclips.ui.score.companion

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.dp

internal fun DrawScope.drawSquadKitJersey(
    center: Offset,
    color: Color,
    scale: Float = 1f,
) {
    val s = 4.dp.toPx() * scale
    val jerseyPath = Path().apply {
        moveTo(center.x - s * 0.9f, center.y - s)
        lineTo(center.x - s * 0.4f, center.y - s * 1.2f)
        lineTo(center.x - s * 0.2f, center.y - s * 0.95f)
        lineTo(center.x + s * 0.2f, center.y - s * 0.95f)
        lineTo(center.x + s * 0.4f, center.y - s * 1.2f)
        lineTo(center.x + s * 0.9f, center.y - s)
        lineTo(center.x + s * 1.2f, center.y - s * 0.4f)
        lineTo(center.x + s * 0.8f, center.y - s * 0.3f)
        lineTo(center.x + s * 0.8f, center.y + s)
        lineTo(center.x - s * 0.8f, center.y + s)
        lineTo(center.x - s * 0.8f, center.y - s * 0.3f)
        lineTo(center.x - s * 1.2f, center.y - s * 0.4f)
        close()
    }
    drawPath(path = jerseyPath, color = Color.Black.copy(alpha = 0.5f), style = Stroke(width = 1.2.dp.toPx()))
    drawPath(path = jerseyPath, color = color)
    drawPath(path = jerseyPath, color = Color.White, style = Stroke(width = 0.8.dp.toPx()))
}

internal fun DrawScope.drawShootingDangerCone(
    cx: Float,
    cy: Float,
    targetX: Float,
) {
    val conePath = Path().apply {
        moveTo(cx, cy)
        lineTo(targetX, size.height * 0.35f)
        lineTo(targetX, size.height * 0.65f)
        close()
    }
    drawPath(
        path = conePath,
        brush = Brush.linearGradient(
            colors = listOf(Color(0xFFF59E0B).copy(alpha = 0.40f), Color(0xFFFBBF24).copy(alpha = 0.08f)),
            start = Offset(cx, cy),
            end = Offset(targetX, size.height * 0.5f),
        ),
    )
    drawPath(
        path = conePath,
        color = Color(0xFFFBBF24).copy(alpha = 0.75f),
        style = Stroke(
            width = 1.2.dp.toPx(),
            pathEffect = PathEffect.dashPathEffect(floatArrayOf(8f, 6f)),
        ),
    )
    drawCircle(color = Color.White, radius = 4.2.dp.toPx(), center = Offset(targetX, size.height * 0.5f))
    drawCircle(color = Color(0xFFF59E0B), radius = 3.5.dp.toPx(), center = Offset(targetX, size.height * 0.5f))
}

internal fun DrawScope.drawAnimatedBall(
    startX: Float,
    startY: Float,
    endX: Float,
    endY: Float,
    progress: Float,
    isShotArc: Boolean = true,
) {
    val t = progress.coerceIn(0f, 1f)
    val groundX = startX + (endX - startX) * t
    val groundY = startY + (endY - startY) * t
    val loft = if (isShotArc) (4f * t * (1f - t)) * 10.dp.toPx() else (4f * t * (1f - t)) * 4.dp.toPx()
    val shadowScale = (1f - (4f * t * (1f - t)) * 0.35f)
    drawCircle(
        color = Color.Black.copy(alpha = 0.45f * shadowScale),
        radius = 3.8.dp.toPx() * shadowScale,
        center = Offset(groundX, groundY + 1.5.dp.toPx()),
    )
    drawCircle(color = Color.White, radius = 3.4.dp.toPx(), center = Offset(groundX, groundY - loft))
    drawCircle(
        color = Color(0xFFCBD5E1),
        radius = 2.4.dp.toPx(),
        center = Offset(groundX, groundY - loft),
        style = Stroke(width = 0.8.dp.toPx()),
    )
}
