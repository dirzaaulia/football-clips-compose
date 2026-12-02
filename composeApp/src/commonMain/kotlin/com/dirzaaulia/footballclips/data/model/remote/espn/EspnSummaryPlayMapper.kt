package com.dirzaaulia.footballclips.data.model.remote.espn

import com.dirzaaulia.footballclips.domain.model.PitchPlay

internal fun normalizeEspnCoord(value: Float?): Float? {
    val raw = value ?: return null
    val scaled = if (raw in 0f..1.001f) raw * 100f else raw
    return scaled.coerceIn(0f, 100f)
}

internal fun EspnCommentaryDto.toPitchPlay(homeTeamName: String, awayTeamName: String): PitchPlay? {
    val p = play ?: return null
    val pType = (p.type?.type ?: p.type?.text ?: "").lowercase()
    val isShot = pType.contains("shot") || pType.contains("attempt")
    val isCorner = pType.contains("corner")
    val isGoal = pType.contains("goal")
    val isCard = pType.contains("card")
    val isSub = pType.contains("sub")
    if (!isShot && !isCorner && !isGoal && !isCard && !isSub) return null

    val isHome = p.team?.displayName?.equals(homeTeamName, ignoreCase = true) == true
    val sideName = if (isHome) homeTeamName else awayTeamName
    val clockStr = p.clock?.displayValue ?: time?.displayValue ?: "0'"
    val (fx, fy) = resolvePlayCoords(p, isHome, isShot, isCorner, isGoal)

    return PitchPlay(
        id = p.id ?: "${clockStr}_$pType",
        clock = clockStr,
        period = p.period?.number ?: 1,
        type = if (isShot) "shot" else if (isCorner) "corner" else if (isGoal) "goal" else pType,
        typeText = p.type?.text ?: pType.replaceFirstChar { it.uppercase() },
        text = text ?: p.text ?: "$sideName $pType",
        teamName = sideName,
        player = p.participants?.firstOrNull()?.athlete?.displayName,
        assistPlayer = p.participants?.getOrNull(1)?.athlete?.displayName,
        xPercent = fx,
        yPercent = fy,
        targetXPercent = normalizeEspnCoord(p.fieldPosition2X) ?: if (isShot) (if (isHome) 100f else 0f) else null,
        targetYPercent = normalizeEspnCoord(p.fieldPosition2Y) ?: if (isShot) 50f else null,
    )
}

private fun resolvePlayCoords(
    p: EspnPlayDto,
    isHome: Boolean,
    isShot: Boolean,
    isCorner: Boolean,
    isGoal: Boolean,
): Pair<Float, Float> {
    val rawX = normalizeEspnCoord(p.fieldPositionX)
    val rawY = normalizeEspnCoord(p.fieldPositionY)
    if (rawX != null && rawY != null) return Pair(rawX, rawY)

    val defX = when {
        isGoal -> if (isHome) 92f else 8f
        isShot -> if (isHome) 80f else 20f
        isCorner -> if (isHome) 98f else 2f
        else -> if (isHome) 58f else 42f
    }
    return Pair(defX, if (isCorner) 6f else 50f)
}
