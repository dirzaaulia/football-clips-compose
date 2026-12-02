package com.dirzaaulia.footballclips.ui.score.companion

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.data.model.remote.HeatmapPointDto
import com.dirzaaulia.footballclips.data.model.remote.MatchTacticsDto
import com.dirzaaulia.footballclips.data.model.remote.PassNetworkSideDto
import com.dirzaaulia.footballclips.data.model.remote.ShotEventDto
import com.dirzaaulia.footballclips.domain.model.PitchPlay
import kotlin.math.hypot

@Composable
internal fun PitchCanvas(
    plays: List<PitchPlay>,
    selectedPlay: PitchPlay?,
    homeColor: Color?,
    awayColor: Color?,
    onSelectPlay: (PitchPlay) -> Unit,
    viewMode: PitchViewMode = PitchViewMode.SHOTS,
    tactics: MatchTacticsDto? = null,
    tacticsShots: List<ShotEventDto> = emptyList(),
    heatmapPoints: List<HeatmapPointDto> = emptyList(),
    passNetworkSide: String = "home",
    modifier: Modifier = Modifier,
) {
    val (pulseRadius, pulseAlpha, ballProgress) = rememberPitchPulseAnimations()
    val hColor = homeColor ?: Color(0xFFDFFF00)
    val aColor = awayColor ?: Color(0xFF38BDF8)
    val network = resolveSelectedPassNetwork(tactics = tactics, side = passNetworkSide)

    Box(modifier = modifier) {
        Canvas(
            modifier = Modifier.fillMaxSize().pointerInput(plays) {
                detectTapGestures { tap ->
                    findClosestPlay(plays, tap.x, tap.y, size.width.toFloat(), size.height.toFloat())
                        ?.let(onSelectPlay)
                }
            },
        ) {
            drawFmPitchMarkings()
            when (viewMode) {
                PitchViewMode.SHOTS -> drawShotMap(plays, selectedPlay, hColor, aColor, tacticsShots)
                PitchViewMode.HEATMAP -> drawHeatmap(plays, hColor, aColor, heatmapPoints)
                PitchViewMode.PASSES -> drawPassNetwork(network, if (passNetworkSide == "away") aColor else hColor)
                PitchViewMode.CONTROL -> tactics?.zoneControl?.let { drawZoneControlGrid(it, hColor, aColor) }
                PitchViewMode.REPLAY -> {
                    drawPlayNodes(plays, selectedPlay, hColor, aColor)
                    drawSelectedFmPlay(selectedPlay, pulseRadius, pulseAlpha, ballProgress, hColor, aColor)
                }
            }
        }
        PitchEmptyStateOverlay(
            viewMode = viewMode,
            network = network,
            zoneControlAvailable = tactics?.zoneControl?.available == true,
            modifier = Modifier.align(Alignment.Center),
        )
    }
}

@Composable
private fun rememberPitchPulseAnimations(): Triple<Float, Float, Float> {
    val transition = rememberInfiniteTransition()
    val pulseRadius by transition.animateFloat(
        initialValue = 6f,
        targetValue = 24f,
        animationSpec = infiniteRepeatable(tween(1200, easing = FastOutSlowInEasing), RepeatMode.Restart),
    )
    val pulseAlpha by transition.animateFloat(
        initialValue = 0.6f,
        targetValue = 0.0f,
        animationSpec = infiniteRepeatable(tween(1200, easing = FastOutSlowInEasing), RepeatMode.Restart),
    )
    val ballProgress by transition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(1200, easing = LinearEasing), RepeatMode.Restart),
    )
    return Triple(pulseRadius, pulseAlpha, ballProgress)
}

@Composable
private fun PitchEmptyStateOverlay(
    viewMode: PitchViewMode,
    network: PassNetworkSideDto,
    zoneControlAvailable: Boolean,
    modifier: Modifier = Modifier,
) {
    val message = when {
        viewMode == PitchViewMode.PASSES && (!network.available || network.nodes.isEmpty()) ->
            "Pass network unavailable: upstream feed omits sufficient passing coordinates."
        viewMode == PitchViewMode.CONTROL && !zoneControlAvailable ->
            "18-zone pitch control activates automatically for Tier-1 spatial fixtures."
        else -> null
    } ?: return
    Surface(
        shape = RoundedCornerShape(10.dp),
        color = Color(0xFF0A0A0C).copy(alpha = 0.9f),
        modifier = modifier.padding(horizontal = 24.dp),
    ) {
        Text(
            text = message,
            color = Color(0xFFCBD5E1),
            fontSize = 11.sp,
            fontWeight = FontWeight.SemiBold,
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
        )
    }
}

private fun resolveSelectedPassNetwork(tactics: MatchTacticsDto?, side: String): PassNetworkSideDto {
    if (tactics == null) return PassNetworkSideDto()
    return if (side == "away") tactics.passNetwork.away else tactics.passNetwork.home
}

private fun findClosestPlay(
    plays: List<PitchPlay>,
    tapX: Float,
    tapY: Float,
    width: Float,
    height: Float,
): PitchPlay? {
    var closest: PitchPlay? = null
    var minDist = Float.MAX_VALUE
    plays.forEach { p ->
        val px = (p.xPercent ?: 50f) / 100f * width
        val py = (p.yPercent ?: 50f) / 100f * height
        val dist = hypot(px - tapX, py - tapY)
        if (dist < minDist) {
            minDist = dist
            closest = p
        }
    }
    return if (minDist < 80f) closest else null
}

private fun DrawScope.drawPlayNodes(
    plays: List<PitchPlay>,
    selected: PitchPlay?,
    homeColor: Color,
    awayColor: Color,
) {
    for (p in plays) {
        if (p.id == selected?.id) continue
        val px = p.xPercent ?: continue
        val py = p.yPercent ?: continue
        val isGk = (px < 12f || px > 88f) && (py in 25f..45f)
        drawSquadKitJersey(
            center = Offset((px / 100f) * size.width, (py / 100f) * size.height),
            color = if (isGk) Color(0xFFF59E0B) else if (px < 50f) homeColor else awayColor,
            scale = 0.75f,
        )
    }
}

private fun DrawScope.drawSelectedFmPlay(
    play: PitchPlay?,
    pulseRadius: Float,
    pulseAlpha: Float,
    ballProgress: Float,
    homeColor: Color,
    awayColor: Color,
) {
    play ?: return
    val px = (play.xPercent ?: return).coerceIn(6.5f, 95.5f)
    val py = (play.yPercent ?: return).coerceIn(5.5f, 62.5f)
    val cx = (px / 100f) * size.width
    val cy = (py / 100f) * size.height
    val ringColor = resolveMarkerColor(play)
    val tokenColor = if (cx <= size.width / 2f) homeColor else awayColor
    val tx = (play.targetXPercent ?: if (play.isShot || play.isGoal) (if (cx <= size.width / 2f) 97f else 3f) else null)?.coerceIn(3f, 97f)
    val ty = play.targetYPercent?.coerceIn(16f, 52f) ?: if (play.isShot || play.isGoal) 50f else null

    if (tx != null && ty != null) {
        val targetX = (tx / 100f) * size.width
        val targetY = (ty / 100f) * size.height
        if (play.isShot || play.isGoal) drawShootingDangerCone(cx, cy, targetX)
        drawLine(
            color = ringColor.copy(alpha = 0.8f),
            start = Offset(cx, cy),
            end = Offset(targetX, targetY),
            strokeWidth = 2.dp.toPx(),
            pathEffect = PathEffect.dashPathEffect(floatArrayOf(10f, 8f)),
        )
        drawAnimatedBall(cx + (targetX - cx) * ballProgress, cy + (targetY - cy) * ballProgress)
    }
    drawCircle(color = tokenColor.copy(alpha = pulseAlpha), radius = pulseRadius * density, center = Offset(cx, cy))
    drawSquadKitJersey(center = Offset(cx, cy), color = tokenColor, scale = 1.25f)
}
