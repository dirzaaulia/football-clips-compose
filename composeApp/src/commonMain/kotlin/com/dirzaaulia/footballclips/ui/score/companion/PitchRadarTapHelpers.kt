package com.dirzaaulia.footballclips.ui.score.companion

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import com.dirzaaulia.footballclips.data.model.remote.PassNodeDto
import com.dirzaaulia.footballclips.data.model.remote.ShotEventDto
import com.dirzaaulia.footballclips.domain.model.PitchPlay
import kotlin.math.hypot

internal fun handlePitchTap(
    viewMode: PitchViewMode,
    tap: Offset,
    width: Float,
    height: Float,
    tapRadiusPx: Float,
    plays: List<PitchPlay>,
    shots: List<ShotEventDto>,
    nodes: List<PassNodeDto>,
    onSelectPlay: (PitchPlay) -> Unit,
    onSelectShot: (ShotEventDto) -> Unit,
    onSelectPassNode: (PassNodeDto) -> Unit,
) {
    when (viewMode) {
        PitchViewMode.SHOTS -> findClosestShot(shots, tap.x, tap.y, width, height, tapRadiusPx)?.let(onSelectShot)
            ?: findClosestPlay(plays, tap.x, tap.y, width, height, tapRadiusPx)?.let(onSelectPlay)
        PitchViewMode.PASSES -> findClosestPassNode(nodes, tap.x, tap.y, width, height, tapRadiusPx)?.let(onSelectPassNode)
        else -> findClosestPlay(plays, tap.x, tap.y, width, height, tapRadiusPx)?.let(onSelectPlay)
    }
}

internal fun findClosestPlay(
    plays: List<PitchPlay>,
    tapX: Float,
    tapY: Float,
    w: Float,
    h: Float,
    maxDist: Float,
): PitchPlay? = plays
    .minByOrNull { hypot(((it.xPercent ?: 50f) / 100f * w) - tapX, ((it.yPercent ?: 50f) / 100f * h) - tapY) }
    ?.takeIf { hypot(((it.xPercent ?: 50f) / 100f * w) - tapX, ((it.yPercent ?: 50f) / 100f * h) - tapY) <= maxDist }

internal fun findClosestShot(
    shots: List<ShotEventDto>,
    tapX: Float,
    tapY: Float,
    w: Float,
    h: Float,
    maxDist: Float,
): ShotEventDto? = shots
    .minByOrNull { hypot((it.x.toFloat() / 100f * w) - tapX, (it.y.toFloat() / 100f * h) - tapY) }
    ?.takeIf { hypot((it.x.toFloat() / 100f * w) - tapX, (it.y.toFloat() / 100f * h) - tapY) <= maxDist }

internal fun findClosestPassNode(
    nodes: List<PassNodeDto>,
    tapX: Float,
    tapY: Float,
    w: Float,
    h: Float,
    maxDist: Float,
): PassNodeDto? = nodes
    .minByOrNull { hypot((it.x.toFloat() / 100f * w) - tapX, (it.y.toFloat() / 100f * h) - tapY) }
    ?.takeIf { hypot((it.x.toFloat() / 100f * w) - tapX, (it.y.toFloat() / 100f * h) - tapY) <= maxDist }

internal fun resolvePlayTeamColor(
    play: PitchPlay,
    homeTeamName: String,
    awayTeamName: String,
    homeColor: Color,
    awayColor: Color,
    fallbackX: Float,
): Color {
    if (play.side.equals("away", ignoreCase = true)) return awayColor
    if (play.side.equals("home", ignoreCase = true)) return homeColor
    val name = play.teamName.orEmpty()
    if (name.isNotBlank()) {
        if (awayTeamName.isNotBlank() && name.equals(awayTeamName, ignoreCase = true)) return awayColor
        if (homeTeamName.isNotBlank() && name.equals(homeTeamName, ignoreCase = true)) return homeColor
    }
    return if (fallbackX < 50f) homeColor else awayColor
}
