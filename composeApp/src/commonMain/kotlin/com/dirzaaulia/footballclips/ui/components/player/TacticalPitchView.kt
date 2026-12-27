package com.dirzaaulia.footballclips.ui.components.player

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.domain.model.StarterPlayer
import com.dirzaaulia.footballclips.util.contrastingOnColor

private val PitchGrassDark = Color(0xFF0B0C10)
private val PitchGrassLight = Color(0xFF111318)
private val PitchLineColor = Color.White.copy(alpha = 0.24f)

@Composable
fun TacticalPitchView(
    formation: String?,
    starters: List<StarterPlayer>,
    isHome: Boolean = true,
    teamColor: Color? = null,
    modifier: Modifier = Modifier,
) {
    var selectedPlayer by remember { mutableStateOf<StarterPlayer?>(null) }
    val lineCounts = remember(formation, starters.size) { parseFormationLines(formation, starters.size) }

    Surface(
        shape = RoundedCornerShape(12.dp),
        color = PitchGrassDark,
        modifier = modifier.fillMaxWidth().aspectRatio(0.84f),
    ) {
        Box(modifier = Modifier.fillMaxSize().clipToBounds()) {
            PitchCanvas(modifier = Modifier.fillMaxSize())
            PitchPlayersOverlay(
                starters = starters,
                lineCounts = lineCounts,
                isHome = isHome,
                teamColor = teamColor,
                selectedPlayer = selectedPlayer,
                onPlayerClick = { selectedPlayer = if (selectedPlayer == it) null else it },
            )
        }
    }
}

@Composable
private fun PitchCanvas(modifier: Modifier = Modifier) {
    Canvas(modifier = modifier.clipToBounds()) {
        drawGrassStripes()
        drawHalfPitchMarkings()
    }
}

private fun DrawScope.drawGrassStripes() {
    val stripeHeight = size.height / 6f
    for (i in 1 until 6 step 2) {
        drawRect(color = PitchGrassLight, topLeft = Offset(0f, i * stripeHeight), size = Size(size.width, stripeHeight))
    }
}

private fun DrawScope.drawHalfPitchMarkings() {
    val stroke = Stroke(width = 1.4.dp.toPx())
    val margin = 8.dp.toPx()
    val pitchW = size.width - (margin * 2f)
    val pitchH = size.height - (margin * 2f)
    val bw = pitchW * 0.62f
    val bh = pitchH * 0.24f
    val sbw = pitchW * 0.28f
    val sbh = pitchH * 0.085f
    val penSpotY = size.height - margin - (bh * 0.68f)
    drawRoundRect(PitchLineColor, Offset(margin, margin), Size(pitchW, pitchH), CornerRadius(6.dp.toPx(), 6.dp.toPx()), stroke)
    drawArc(PitchLineColor, 0f, 180f, false, Offset(size.width / 2f - pitchW * 0.17f, margin - pitchW * 0.17f), Size(pitchW * 0.34f, pitchW * 0.34f), style = stroke)
    drawCircle(PitchLineColor, 2.5.dp.toPx(), Offset(size.width / 2f, margin))
    drawRect(PitchLineColor, Offset((size.width - bw) / 2f, size.height - margin - bh), Size(bw, bh), style = stroke)
    drawRect(PitchLineColor, Offset((size.width - sbw) / 2f, size.height - margin - sbh), Size(sbw, sbh), style = stroke)
    drawCircle(PitchLineColor, 2.5.dp.toPx(), Offset(size.width / 2f, penSpotY))
    val arcR = pitchW * 0.14f
    drawArc(PitchLineColor, 212f, 116f, false, Offset(size.width / 2f - arcR, penSpotY - arcR), Size(arcR * 2f, arcR * 2f), style = stroke)
    val netW = pitchW * 0.15f
    drawRect(Color.White.copy(alpha = 0.16f), Offset((size.width - netW) / 2f, size.height - margin), Size(netW, 5.dp.toPx()), style = Stroke(1.dp.toPx()))
}

@Composable
private fun PitchPlayersOverlay(
    starters: List<StarterPlayer>,
    lineCounts: List<Int>,
    isHome: Boolean,
    teamColor: Color?,
    selectedPlayer: StarterPlayer?,
    onPlayerClick: (StarterPlayer) -> Unit,
) {
    val lines = remember(starters, lineCounts) { distributeStarters(starters, lineCounts) }
    Column(
        modifier = Modifier.fillMaxSize().padding(vertical = 12.dp, horizontal = 6.dp),
        verticalArrangement = Arrangement.SpaceBetween,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        lines.reversed().forEach { linePlayers ->
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceEvenly,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                linePlayers.forEach { player ->
                    TacticalPlayerNode(player, isHome, teamColor, selectedPlayer == player) { onPlayerClick(player) }
                }
            }
        }
    }
}

private fun distributeStarters(starters: List<StarterPlayer>, lineCounts: List<Int>): List<List<StarterPlayer>> {
    val result = mutableListOf<List<StarterPlayer>>()
    var idx = 0
    lineCounts.forEach { count ->
        val slice = starters.drop(idx).take(count)
        if (slice.isNotEmpty()) result.add(slice)
        idx += count
    }
    if (idx < starters.size) result.add(starters.drop(idx))
    return result
}

@Composable
private fun TacticalPlayerNode(
    player: StarterPlayer,
    isHome: Boolean,
    teamColor: Color?,
    isSelected: Boolean,
    onClick: () -> Unit,
) {
    val isGK = player.position.equals("GK", ignoreCase = true) || player.position.equals("G", ignoreCase = true)
    val baseColor = teamColor ?: if (isHome) Color(0xFF7098F8) else Color(0xFF4FC3F7)
    val jerseyColor = if (isGK) Color(0xFFF59E0B) else baseColor
    val activeFill = if (isSelected) Color.White else jerseyColor
    val shortName = remember(player.name) {
        val parts = player.name.trim().split(" ")
        if (parts.size > 1) parts.last() else player.name
    }
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = Modifier
            .minimumInteractiveComponentSize()
            .clip(RoundedCornerShape(8.dp))
            .semantics { contentDescription = "${player.name}, ${player.position.ifBlank { "player" }}" }
            .clickable(onClick = onClick)
            .padding(2.dp),
    ) {
        Box(contentAlignment = Alignment.Center, modifier = Modifier.size(28.dp)) {
            JerseyIconCanvas(fill = activeFill, stroke = if (isSelected) jerseyColor else Color.White)
            Text(
                text = player.jersey.ifBlank { "?" },
                fontSize = 11.sp,
                fontWeight = FontWeight.Black,
                color = contrastingOnColor(activeFill),
            )
        }
        Surface(
            color = Color.Black.copy(alpha = 0.82f),
            shape = RoundedCornerShape(4.dp),
            border = if (isSelected) BorderStroke(1.dp, jerseyColor) else null,
            modifier = Modifier.padding(top = 1.dp),
        ) {
            Text(
                text = shortName,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                color = Color.White,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.padding(horizontal = 4.dp, vertical = 1.dp),
            )
        }
    }
}

@Composable
private fun JerseyIconCanvas(fill: Color, stroke: Color) {
    Canvas(modifier = Modifier.fillMaxSize()) {
        val cx = size.width / 2f
        val cy = size.height / 2f
        val s = 9.5.dp.toPx()
        val path = Path().apply {
            moveTo(cx - s * 0.9f, cy - s)
            lineTo(cx - s * 0.4f, cy - s * 1.2f)
            lineTo(cx - s * 0.2f, cy - s * 0.95f)
            lineTo(cx + s * 0.2f, cy - s * 0.95f)
            lineTo(cx + s * 0.4f, cy - s * 1.2f)
            lineTo(cx + s * 0.9f, cy - s)
            lineTo(cx + s * 1.2f, cy - s * 0.35f)
            lineTo(cx + s * 0.8f, cy - s * 0.25f)
            lineTo(cx + s * 0.8f, cy + s)
            lineTo(cx - s * 0.8f, cy + s)
            lineTo(cx - s * 0.8f, cy - s * 0.25f)
            lineTo(cx - s * 1.2f, cy - s * 0.35f)
            close()
        }
        drawPath(path = path, color = fill)
        drawPath(path = path, color = stroke, style = Stroke(width = 1.dp.toPx()))
    }
}

internal fun parseFormationLines(formation: String?, starterCount: Int = 11): List<Int> {
    val parts = formation?.split("-")?.mapNotNull { it.trim().toIntOrNull() }?.filter { it > 0 }.orEmpty()
    if (parts.isEmpty()) return listOf(1, 4, 3, 3)
    val sum = parts.sum()
    return when {
        parts.first() == 1 && sum >= starterCount -> parts
        sum < starterCount -> listOf(1) + parts
        else -> parts
    }
}

