package com.dirzaaulia.footballclips.ui.score.companion

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.dp
import com.dirzaaulia.footballclips.data.model.remote.PassLinkDto
import com.dirzaaulia.footballclips.data.model.remote.PassNetworkSideDto
import com.dirzaaulia.footballclips.data.model.remote.PassNodeDto
import com.dirzaaulia.footballclips.data.model.remote.ZoneCellDto
import com.dirzaaulia.footballclips.data.model.remote.ZoneControlDto
import kotlin.math.abs

private val ZONE_CELL_DASH_EFFECT = PathEffect.dashPathEffect(floatArrayOf(6f, 4f))

internal fun DrawScope.drawPassNetwork(
    network: PassNetworkSideDto,
    teamColor: Color,
    selectedPlayerName: String? = null,
) {
    if (!network.available || network.nodes.isEmpty()) return
    val nodeById = network.nodes.associateBy { it.id }
    val maxLink = network.links.maxOfOrNull { it.count }?.coerceAtLeast(1) ?: 1
    val maxTouches = network.nodes.maxOfOrNull { it.touches }?.coerceAtLeast(1) ?: 1

    network.links.forEach { link ->
        drawPassLinkLine(
            link = link,
            nodeById = nodeById,
            maxLink = maxLink,
            teamColor = teamColor,
            selectedPlayerName = selectedPlayerName,
        )
    }

    network.nodes.forEach { node ->
        drawPassNodeCircle(
            node = node,
            maxTouches = maxTouches,
            teamColor = teamColor,
            selectedPlayerName = selectedPlayerName,
        )
    }
}

private fun DrawScope.drawPassLinkLine(
    link: PassLinkDto,
    nodeById: Map<String, PassNodeDto>,
    maxLink: Int,
    teamColor: Color,
    selectedPlayerName: String?,
) {
    val from = nodeById[link.fromId] ?: return
    val to = nodeById[link.toId] ?: return
    val x1 = (from.x.toFloat().coerceIn(4f, 96f) / 100f) * size.width
    val y1 = (from.y.toFloat().coerceIn(5f, 95f) / 100f) * size.height
    val x2 = (to.x.toFloat().coerceIn(4f, 96f) / 100f) * size.width
    val y2 = (to.y.toFloat().coerceIn(5f, 95f) / 100f) * size.height
    val ratio = link.count.toFloat() / maxLink.toFloat()
    val highlighted = !selectedPlayerName.isNullOrBlank() &&
        (link.fromName.contains(selectedPlayerName, ignoreCase = true) ||
            link.toName.contains(selectedPlayerName, ignoreCase = true))

    drawLine(
        color = teamColor.copy(alpha = if (highlighted) 0.9f else (0.2f + ratio * 0.5f)),
        start = Offset(x1, y1),
        end = Offset(x2, y2),
        strokeWidth = ((1.2f + ratio * 4.2f).dp).toPx(),
    )
}

private fun DrawScope.drawPassNodeCircle(
    node: PassNodeDto,
    maxTouches: Int,
    teamColor: Color,
    selectedPlayerName: String?,
) {
    val cx = (node.x.toFloat().coerceIn(4f, 96f) / 100f) * size.width
    val cy = (node.y.toFloat().coerceIn(5f, 95f) / 100f) * size.height
    val ratio = node.touches.toFloat() / maxTouches.toFloat()
    val radius = (5.5f + ratio * 6.5f).dp.toPx()
    val isSelected = !selectedPlayerName.isNullOrBlank() &&
        node.name.contains(selectedPlayerName, ignoreCase = true)

    drawCircle(
        color = if (isSelected) Color(0xFFDFFF00).copy(alpha = 0.35f) else teamColor.copy(alpha = 0.22f),
        radius = radius * 1.45f,
        center = Offset(cx, cy),
    )
    drawCircle(
        color = if (isSelected) Color(0xFFDFFF00) else teamColor,
        radius = radius,
        center = Offset(cx, cy),
    )
    drawCircle(
        color = Color(0xFF0B0C10),
        radius = radius,
        center = Offset(cx, cy),
        style = Stroke(width = 1.2.dp.toPx()),
    )
}

internal fun DrawScope.drawZoneControlGrid(
    zoneControl: ZoneControlDto,
    homeColor: Color,
    awayColor: Color,
) {
    if (!zoneControl.available || zoneControl.cells.isEmpty()) return
    val marginX = size.width * 0.02f
    val marginY = size.height * 0.03f
    val colW = (size.width - marginX * 2f) / 6f
    val rowH = (size.height - marginY * 2f) / 3f

    zoneControl.cells.forEach { cell ->
        drawSingleZoneCell(
            cell = cell,
            marginX = marginX,
            marginY = marginY,
            colW = colW,
            rowH = rowH,
            homeColor = homeColor,
            awayColor = awayColor,
        )
    }
}

private fun DrawScope.drawSingleZoneCell(
    cell: ZoneCellDto,
    marginX: Float,
    marginY: Float,
    colW: Float,
    rowH: Float,
    homeColor: Color,
    awayColor: Color,
) {
    val left = marginX + cell.col * colW
    val top = marginY + cell.row * rowH
    val isHomeDom = cell.homeShare >= 50.0
    val intensity = (abs(cell.homeShare - 50.0).toFloat() / 110f + 0.08f).coerceAtMost(0.45f)
    val fill = if (cell.eventsCount == 0) {
        Color.White.copy(alpha = 0.02f)
    } else {
        (if (isHomeDom) homeColor else awayColor).copy(alpha = intensity)
    }

    drawRect(color = fill, topLeft = Offset(left, top), size = Size(colW, rowH))
    drawRect(
        color = if (cell.isZone14) Color(0xFFDFFF00).copy(alpha = 0.75f) else Color.White.copy(alpha = 0.12f),
        topLeft = Offset(left, top),
        size = Size(colW, rowH),
        style = if (cell.isZone14) {
            Stroke(width = 1.4.dp.toPx(), pathEffect = ZONE_CELL_DASH_EFFECT)
        } else {
            Stroke(width = 0.6.dp.toPx())
        },
    )
}
