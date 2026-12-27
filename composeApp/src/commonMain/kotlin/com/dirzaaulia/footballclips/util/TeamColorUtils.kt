package com.dirzaaulia.footballclips.util

import androidx.compose.ui.graphics.Color
import kotlin.math.sqrt

private val CONTRAST_ALTERNATIVES = listOf(
    Color(0xFF38BDF8),
    Color(0xFFF59E0B),
    Color(0xFFDFFF00),
    Color(0xFFFB7185),
)

internal fun ensureLegibleTeamColor(color: Color?, fallback: Color): Color {
    if (color == null) return fallback
    val lum = 0.299f * color.red + 0.587f * color.green + 0.114f * color.blue
    if (lum >= 0.22f) return color
    val factor = 2.2f
    return Color(
        red = (color.red * factor + 0.22f).coerceIn(0.25f, 1f),
        green = (color.green * factor + 0.22f).coerceIn(0.25f, 1f),
        blue = (color.blue * factor + 0.22f).coerceIn(0.25f, 1f),
        alpha = 1f,
    )
}

internal fun resolveDistinctTeamColors(home: Color?, away: Color?): Pair<Color, Color> {
    val safeHome = ensureLegibleTeamColor(home, Color(0xFFDFFF00))
    val candidateAway = ensureLegibleTeamColor(away, Color(0xFF38BDF8))
    if (colorDistance(safeHome, candidateAway) >= 0.45f) {
        return safeHome to candidateAway
    }
    val distinctAway = CONTRAST_ALTERNATIVES.firstOrNull { colorDistance(safeHome, it) >= 0.55f }
        ?: Color(0xFF38BDF8)
    return safeHome to distinctAway
}

internal fun contrastingOnColor(background: Color): Color {
    val lum = 0.299f * background.red + 0.587f * background.green + 0.114f * background.blue
    return if (lum >= 0.55f) Color(0xFF0A0A0C) else Color.White
}

private fun colorDistance(a: Color, b: Color): Float {
    val dr = a.red - b.red
    val dg = a.green - b.green
    val db = a.blue - b.blue
    return sqrt(dr * dr + dg * dg + db * db)
}
