package com.dirzaaulia.footballclips.ui.components.affiliate

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlin.math.abs

internal data class ClubKitColors(
    val body: Color,
    val sleeves: Color,
    val accent: Color,
    val labelColor: Color,
    val monogram: String,
)

private val PRESET_CLUB_KITS: List<Pair<String, ClubKitColors>> = listOf(
    "arsenal" to ClubKitColors(Color(0xFFEF0107), Color(0xFFFFFFFF), Color(0xFFD4AF37), Color(0xFFFFFFFF), "ARS"),
    "chelsea" to ClubKitColors(Color(0xFF034694), Color(0xFF034694), Color(0xFFFFFFFF), Color(0xFFFFFFFF), "CHE"),
    "liverpool" to ClubKitColors(Color(0xFFC8102E), Color(0xFFC8102E), Color(0xFF00B2A9), Color(0xFFFFFFFF), "LIV"),
    "manchester city" to ClubKitColors(Color(0xFF6CABDD), Color(0xFF6CABDD), Color(0xFF1C2C5B), Color(0xFF0A0A0C), "MCI"),
    "man city" to ClubKitColors(Color(0xFF6CABDD), Color(0xFF6CABDD), Color(0xFF1C2C5B), Color(0xFF0A0A0C), "MCI"),
    "manchester united" to ClubKitColors(Color(0xFFDA291C), Color(0xFFDA291C), Color(0xFFFBE122), Color(0xFFFFFFFF), "MUN"),
    "man utd" to ClubKitColors(Color(0xFFDA291C), Color(0xFFDA291C), Color(0xFFFBE122), Color(0xFFFFFFFF), "MUN"),
    "tottenham" to ClubKitColors(Color(0xFFF8FAFC), Color(0xFFF8FAFC), Color(0xFF132257), Color(0xFF132257), "TOT"),
    "barcelona" to ClubKitColors(Color(0xFF004D98), Color(0xFFA50044), Color(0xFFEDBB00), Color(0xFFFFFFFF), "FCB"),
    "real madrid" to ClubKitColors(Color(0xFFF8FAFC), Color(0xFFF8FAFC), Color(0xFFFEBE10), Color(0xFF0A0A0C), "RMA"),
    "atletico" to ClubKitColors(Color(0xFFCB3524), Color(0xFFFFFFFF), Color(0xFF272E61), Color(0xFFFFFFFF), "ATM"),
    "bayern" to ClubKitColors(Color(0xFFDC052D), Color(0xFFDC052D), Color(0xFFFFFFFF), Color(0xFFFFFFFF), "BAY"),
    "dortmund" to ClubKitColors(Color(0xFFFDE100), Color(0xFFFDE100), Color(0xFF0A0A0C), Color(0xFF0A0A0C), "BVB"),
    "milan" to ClubKitColors(Color(0xFFFB090B), Color(0xFF111111), Color(0xFFFFFFFF), Color(0xFFFFFFFF), "ACM"),
    "inter" to ClubKitColors(Color(0xFF010E80), Color(0xFF0A0A0C), Color(0xFFF5D033), Color(0xFFFFFFFF), "INT"),
    "juventus" to ClubKitColors(Color(0xFFF1F5F9), Color(0xFF0A0A0C), Color(0xFFDFFF00), Color(0xFF0A0A0C), "JUV"),
    "psg" to ClubKitColors(Color(0xFF004170), Color(0xFF004170), Color(0xFFDA291C), Color(0xFFFFFFFF), "PSG"),
    "indonesia" to ClubKitColors(Color(0xFFD5001C), Color(0xFFD5001C), Color(0xFFFFFFFF), Color(0xFFFFFFFF), "IDN"),
)

private val FALLBACK_PALETTES = listOf(
    ClubKitColors(Color(0xFF1D4ED8), Color(0xFF1E3A8A), Color(0xFFDFFF00), Color(0xFFFFFFFF), ""),
    ClubKitColors(Color(0xFFB91C1C), Color(0xFF7F1D1D), Color(0xFFFFFFFF), Color(0xFFFFFFFF), ""),
    ClubKitColors(Color(0xFF047857), Color(0xFF064E3B), Color(0xFFDFFF00), Color(0xFFFFFFFF), ""),
    ClubKitColors(Color(0xFF6D28D9), Color(0xFF4C1D95), Color(0xFF38BDF8), Color(0xFFFFFFFF), ""),
)

internal fun resolveClubKitColors(clubName: String): ClubKitColors {
    val clean = clubName.lowercase().trim()
    PRESET_CLUB_KITS.firstOrNull { (key, _) -> clean.contains(key) }?.let { return it.second }
    val palette = FALLBACK_PALETTES[abs(clean.hashCode()) % FALLBACK_PALETTES.size]
    val words = clubName.trim().split(Regex("\\s+")).filter { it.isNotBlank() }
    val mono = when {
        words.size >= 2 -> "${words[0].first()}${words[1].first()}".uppercase()
        words.size == 1 -> words[0].take(3).uppercase()
        else -> "FC"
    }
    return palette.copy(monogram = mono)
}

@Composable
internal fun StadiumGlowBackdrop(
    kit: ClubKitColors,
    isDark: Boolean,
    modifier: Modifier = Modifier,
) {
    val baseColor = if (isDark) Color(0xFF101217) else Color(0xFFF3F6FA)
    val glowAlpha = if (isDark) 0.34f else 0.16f
    val beamColor = if (isDark) Color.White.copy(alpha = 0.05f) else kit.accent.copy(alpha = 0.10f)
    Canvas(modifier = modifier.background(baseColor)) {
        drawRect(
            brush = Brush.radialGradient(
                colors = listOf(kit.body.copy(alpha = glowAlpha), Color.Transparent),
                center = Offset(size.width * 0.22f, size.height * 0.45f),
                radius = size.maxDimension * 0.72f,
            ),
        )
        drawLine(
            color = beamColor,
            start = Offset(size.width * 0.65f, 0f),
            end = Offset(size.width * 0.30f, size.height),
            strokeWidth = 24f,
        )
        drawLine(
            color = beamColor,
            start = Offset(size.width * 0.85f, 0f),
            end = Offset(size.width * 0.50f, size.height),
            strokeWidth = 14f,
        )
    }
}

@Composable
internal fun ClubJerseyArtwork(
    clubName: String,
    modifier: Modifier = Modifier,
    compact: Boolean = false,
    tiltDegrees: Float = 0f,
) {
    val kit = remember(clubName) { resolveClubKitColors(clubName) }
    Box(
        modifier = modifier.graphicsLayer { rotationZ = tiltDegrees },
        contentAlignment = Alignment.Center,
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize(0.85f)
                .background(
                    brush = Brush.radialGradient(
                        colors = listOf(
                            kit.body.copy(alpha = 0.28f),
                            Color.Transparent,
                        ),
                    ),
                    shape = CircleShape,
                ),
        )
        Canvas(modifier = Modifier.fillMaxSize()) {
            drawJerseyShape(kit = kit)
        }
        Text(
            text = kit.monogram,
            color = kit.labelColor,
            fontSize = if (compact) 11.sp else 13.sp,
            fontWeight = FontWeight.Black,
            letterSpacing = 0.5.sp,
            modifier = Modifier.padding(top = if (compact) 2.dp else 4.dp),
        )
    }
}

private fun DrawScope.drawJerseyShape(kit: ClubKitColors) {
    val w = size.width
    val h = size.height
    val bodyPath = Path().apply {
        moveTo(w * 0.36f, h * 0.14f)
        quadraticTo(w * 0.50f, h * 0.25f, w * 0.64f, h * 0.14f)
        lineTo(w * 0.92f, h * 0.28f)
        lineTo(w * 0.84f, h * 0.49f)
        lineTo(w * 0.72f, h * 0.43f)
        lineTo(w * 0.72f, h * 0.88f)
        lineTo(w * 0.28f, h * 0.88f)
        lineTo(w * 0.28f, h * 0.43f)
        lineTo(w * 0.16f, h * 0.49f)
        lineTo(w * 0.08f, h * 0.28f)
        close()
    }
    drawPath(
        path = bodyPath,
        brush = Brush.verticalGradient(
            colors = listOf(kit.body, kit.sleeves.copy(alpha = 0.92f)),
            startY = h * 0.14f,
            endY = h * 0.88f,
        ),
    )
    drawPath(
        path = bodyPath,
        color = kit.accent.copy(alpha = 0.75f),
        style = Stroke(width = (w * 0.025f).coerceAtLeast(1.5f)),
    )
    drawLine(
        color = kit.accent.copy(alpha = 0.35f),
        start = Offset(w * 0.29f, h * 0.81f),
        end = Offset(w * 0.71f, h * 0.81f),
        strokeWidth = (h * 0.035f).coerceAtLeast(1.5f),
    )
}
