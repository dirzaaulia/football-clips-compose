package com.dirzaaulia.footballclips.ui.score.companion

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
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
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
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
import com.dirzaaulia.footballclips.data.model.remote.PassNodeDto
import com.dirzaaulia.footballclips.data.model.remote.ShotEventDto
import com.dirzaaulia.footballclips.domain.model.PitchPlay
import com.dirzaaulia.footballclips.ui.theme.AppBrand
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
    isPlaying: Boolean = false,
    modifier: Modifier = Modifier,
) {
    val pulse = if (viewMode == PitchViewMode.REPLAY && isPlaying) rememberPitchPulseAnimations() else (14f to 0.25f)
    val ballProgress = rememberBallProgress(selectedPlay?.id, viewMode == PitchViewMode.REPLAY, isPlaying)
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
                        viewMode, tap, size.width.toFloat(), size.height.toFloat(), tapRadiusPx,
                        plays, tacticsShots, network.nodes, onSelectPlay, onSelectShot, onSelectPassNode,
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
                    drawSelectedFmPlay(selectedPlay, pulse.first, pulse.second, ballProgress, hColor, aColor, homeTeamName, awayTeamName)
                }
            }
        }
        PitchEmptyStateOverlay(viewMode, network, tactics?.zoneControl?.available == true, isProLabUnlocked, Modifier.align(Alignment.Center))
    }
}

@Composable
private fun rememberBallProgress(playId: String?, active: Boolean, isPlaying: Boolean): Float {
    val anim = remember { Animatable(1f) }
    LaunchedEffect(playId, active, isPlaying) {
        if (!active || playId == null) {
            anim.snapTo(1f)
            return@LaunchedEffect
        }
        anim.snapTo(0f)
        anim.animateTo(1f, animationSpec = tween(durationMillis = if (isPlaying) 900 else 650, easing = FastOutSlowInEasing))
    }
    return anim.value
}

@Composable
private fun rememberPitchPulseAnimations(): Pair<Float, Float> {
    val transition = rememberInfiniteTransition()
    val pulseRadius by transition.animateFloat(
        initialValue = 6f,
        targetValue = 22f,
        animationSpec = infiniteRepeatable(tween(1100, easing = FastOutSlowInEasing), RepeatMode.Restart),
    )
    val pulseAlpha by transition.animateFloat(
        initialValue = 0.55f,
        targetValue = 0.0f,
        animationSpec = infiniteRepeatable(tween(1100, easing = FastOutSlowInEasing), RepeatMode.Restart),
    )
    return pulseRadius to pulseAlpha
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
            "Unlock advanced pitch views with ${AppBrand.PRO_NAME} Lifetime."
        viewMode == PitchViewMode.PASSES && (!network.available || network.nodes.isEmpty()) ->
            "Pass links need more event positions from this match."
        viewMode == PitchViewMode.CONTROL && !zoneControlAvailable ->
            "Zone control requires at least 10 match events with pitch positions."
        else -> null
    } ?: return
    Surface(shape = RoundedCornerShape(10.dp), color = Color(0xFF0A0A0C).copy(alpha = 0.9f), modifier = modifier.padding(horizontal = 24.dp)) {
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
        val col = resolvePlayTeamColor(p, homeTeamName, awayTeamName, homeColor, awayColor, px)
        drawSquadKitJersey(center = Offset((px / 100f) * size.width, (py / 100f) * size.height), color = col, scale = 0.72f)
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
    val isAway = play.side.equals("away", true) ||
        (play.side.isNullOrBlank() && awayTeamName.isNotBlank() && play.teamName.equals(awayTeamName, true))
    val ringColor = resolveMarkerColor(play)
    val tokenColor = if (isAway) awayColor else homeColor
    val defaultGoalX = if (isAway) 2.5f else 97.5f
    val tx = (play.targetXPercent ?: if (play.isShot || play.isGoal) defaultGoalX else null)?.coerceIn(2f, 98f)
    val ty = play.targetYPercent?.coerceIn(4f, 96f) ?: if (play.isShot || play.isGoal) 50f else null
    if (tx != null && ty != null) {
        val targetX = (tx / 100f) * size.width
        val targetY = (ty / 100f) * size.height
        if (play.isShot || play.isGoal) drawShootingDangerCone(cx, cy, targetX)
        drawLine(ringColor.copy(alpha = 0.8f), Offset(cx, cy), Offset(targetX, targetY), 2.dp.toPx(), pathEffect = REPLAY_TRAJECTORY_DASH)
        drawAnimatedBall(cx, cy, targetX, targetY, ballProgress, play.isShot || play.isGoal)
    }
    drawCircle(tokenColor.copy(alpha = pulseAlpha), pulseRadius * density, Offset(cx, cy))
    drawSquadKitJersey(center = Offset(cx, cy), color = tokenColor, scale = 1.2f)
}

