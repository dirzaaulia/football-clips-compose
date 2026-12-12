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
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.data.model.remote.HeatmapPointDto
import com.dirzaaulia.footballclips.data.model.remote.MatchTacticsDto
import com.dirzaaulia.footballclips.data.model.remote.PassNetworkSideDto
import com.dirzaaulia.footballclips.ui.theme.AppBrand
import com.dirzaaulia.footballclips.data.model.remote.PassNodeDto
import com.dirzaaulia.footballclips.data.model.remote.ShotEventDto
import com.dirzaaulia.footballclips.domain.model.PitchPlay
import com.dirzaaulia.footballclips.util.resolveDistinctTeamColors

private val REPLAY_TRAJECTORY_DASH = PathEffect.dashPathEffect(floatArrayOf(10f, 8f))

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
    selectedShot: ShotEventDto? = null,
    onSelectShot: (ShotEventDto) -> Unit = {},
    selectedPassNode: PassNodeDto? = null,
    onSelectPassNode: (PassNodeDto) -> Unit = {},
    homeTeamName: String = "",
    awayTeamName: String = "",
    isProLabUnlocked: Boolean = true,
    modifier: Modifier = Modifier,
) {
    val replayAnim = if (viewMode == PitchViewMode.REPLAY) rememberPitchPulseAnimations() else Triple(0f, 0f, 0f)
    val (hColor, aColor) = resolveDistinctTeamColors(homeColor, awayColor)
    val network = if (passNetworkSide == "away") {
        tactics?.passNetwork?.away ?: PassNetworkSideDto()
    } else {
        tactics?.passNetwork?.home ?: PassNetworkSideDto()
    }
    val tapRadiusPx = with(LocalDensity.current) { 48.dp.toPx() }
    val textMeasurer = rememberTextMeasurer()

    Box(modifier = modifier) {
        Canvas(
            modifier = Modifier.fillMaxSize().pointerInput(viewMode, plays, tacticsShots, network, tapRadiusPx) {
                detectTapGestures { tap ->
                    handlePitchTap(
                        viewMode = viewMode,
                        tap = tap,
                        width = size.width.toFloat(),
                        height = size.height.toFloat(),
                        tapRadiusPx = tapRadiusPx,
                        plays = plays,
                        shots = tacticsShots,
                        nodes = network.nodes,
                        onSelectPlay = onSelectPlay,
                        onSelectShot = onSelectShot,
                        onSelectPassNode = onSelectPassNode,
                    )
                }
            },
        ) {
            drawFmPitchMarkings()
            when (viewMode) {
                PitchViewMode.SHOTS -> drawShotMap(plays, selectedPlay, hColor, aColor, tacticsShots, selectedShot?.id)
                PitchViewMode.HEATMAP -> if (isProLabUnlocked) drawHeatmap(plays, hColor, aColor, heatmapPoints)
                PitchViewMode.PASSES -> if (isProLabUnlocked) drawPassNetwork(network, if (passNetworkSide == "away") aColor else hColor, selectedPassNode?.name, textMeasurer)
                PitchViewMode.CONTROL -> if (isProLabUnlocked) tactics?.zoneControl?.let { drawZoneControlGrid(it, hColor, aColor, textMeasurer) }
                PitchViewMode.REPLAY -> {
                    drawPlayNodes(plays, selectedPlay, hColor, aColor, homeTeamName, awayTeamName)
                    drawSelectedFmPlay(selectedPlay, replayAnim.first, replayAnim.second, replayAnim.third, hColor, aColor, homeTeamName, awayTeamName)
                }
            }
        }
        PitchEmptyStateOverlay(
            viewMode = viewMode,
            network = network,
            zoneControlAvailable = tactics?.zoneControl?.available == true,
            isProLabUnlocked = isProLabUnlocked,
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
    isProLabUnlocked: Boolean,
    modifier: Modifier = Modifier,
) {
    val isProMode = viewMode == PitchViewMode.HEATMAP || viewMode == PitchViewMode.PASSES || viewMode == PitchViewMode.CONTROL
    val message = when {
        isProMode && !isProLabUnlocked ->
            "Pro Tactical Lab unlocks exclusively with ${AppBrand.PRO_NAME} Lifetime."
        viewMode == PitchViewMode.PASSES && (!network.available || network.nodes.isEmpty()) ->
            "Pass network unavailable: upstream feed omits sufficient passing coordinates."
        viewMode == PitchViewMode.CONTROL && !zoneControlAvailable ->
            "Zone control requires at least 10 match events with pitch coordinates."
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

private fun DrawScope.drawPlayNodes(
    plays: List<PitchPlay>,
    selected: PitchPlay?,
    homeColor: Color,
    awayColor: Color,
    homeTeamName: String,
    awayTeamName: String,
) {
    for (p in plays) {
        if (p.id == selected?.id) continue
        val px = (p.xPercent ?: continue).coerceIn(4f, 96f)
        val py = (p.yPercent ?: continue).coerceIn(4f, 96f)
        val isGk = (px < 12f || px > 88f) && (py in 25f..75f)
        val col = if (isGk) Color(0xFFF59E0B) else resolvePlayTeamColor(p, homeTeamName, awayTeamName, homeColor, awayColor, px)
        drawSquadKitJersey(center = Offset((px / 100f) * size.width, (py / 100f) * size.height), color = col, scale = 0.75f)
    }
}

private fun DrawScope.drawSelectedFmPlay(
    play: PitchPlay?,
    pulseRadius: Float,
    pulseAlpha: Float,
    ballProgress: Float,
    homeColor: Color,
    awayColor: Color,
    homeTeamName: String,
    awayTeamName: String,
) {
    play ?: return
    val px = (play.xPercent ?: return).coerceIn(4f, 96f)
    val py = (play.yPercent ?: return).coerceIn(4f, 96f)
    val cx = (px / 100f) * size.width
    val cy = (py / 100f) * size.height
    val ringColor = resolveMarkerColor(play)
    val tokenColor = resolvePlayTeamColor(play, homeTeamName, awayTeamName, homeColor, awayColor, px)
    val tx = (play.targetXPercent ?: if (play.isShot || play.isGoal) (if (px <= 50f) 97f else 3f) else null)?.coerceIn(3f, 97f)
    val ty = play.targetYPercent?.coerceIn(4f, 96f) ?: if (play.isShot || play.isGoal) 50f else null

    if (tx != null && ty != null) {
        val targetX = (tx / 100f) * size.width
        val targetY = (ty / 100f) * size.height
        if (play.isShot || play.isGoal) drawShootingDangerCone(cx, cy, targetX)
        drawLine(color = ringColor.copy(alpha = 0.8f), start = Offset(cx, cy), end = Offset(targetX, targetY), strokeWidth = 2.dp.toPx(), pathEffect = REPLAY_TRAJECTORY_DASH)
        drawAnimatedBall(cx + (targetX - cx) * ballProgress, cy + (targetY - cy) * ballProgress)
    }
    drawCircle(color = tokenColor.copy(alpha = pulseAlpha), radius = pulseRadius * density, center = Offset(cx, cy))
    drawSquadKitJersey(center = Offset(cx, cy), color = tokenColor, scale = 1.25f)
}
