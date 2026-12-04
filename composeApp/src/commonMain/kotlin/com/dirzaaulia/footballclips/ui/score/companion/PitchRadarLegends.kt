package com.dirzaaulia.footballclips.ui.score.companion

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.data.model.remote.HeatmapPointDto
import com.dirzaaulia.footballclips.data.model.remote.ShotEventDto
import com.dirzaaulia.footballclips.data.model.remote.ZoneControlDto
import kotlin.math.roundToInt

@Composable
internal fun PitchModeLegendSection(
    activeMode: PitchViewMode,
    shots: List<ShotEventDto>,
    selectedShot: ShotEventDto?,
    onSelectShot: (ShotEventDto) -> Unit,
    heatmapSide: String,
    onSelectHeatmapSide: (String) -> Unit,
    heatmapPoints: List<HeatmapPointDto>,
    zoneControl: ZoneControlDto?,
    homeTeam: String,
    awayTeam: String,
    homeColor: Color,
    awayColor: Color,
) {
    when (activeMode) {
        PitchViewMode.SHOTS -> {
            ShotColorLegendRow()
            if (shots.isNotEmpty()) {
                ShotMobileStepperRow(shots = shots, selectedShot = selectedShot, onSelectShot = onSelectShot)
            }
        }
        PitchViewMode.HEATMAP -> HeatmapLegendAndFilterRow(
            heatmapSide = heatmapSide,
            onSelectHeatmapSide = onSelectHeatmapSide,
            points = heatmapPoints,
            homeTeam = homeTeam,
            awayTeam = awayTeam,
        )
        PitchViewMode.CONTROL -> zoneControl?.let {
            ZoneControlLegendRow(
                homeTeam = homeTeam,
                awayTeam = awayTeam,
                homeColor = homeColor,
                awayColor = awayColor,
                zoneControl = it,
            )
        }
        else -> Unit
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun ShotColorLegendRow() {
    FlowRow(
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
        modifier = Modifier.fillMaxWidth(),
    ) {
        LegendDot(color = Color(0xFFDFFF00), label = "Goal")
        LegendDot(color = Color(0xFF38BDF8), label = "On Target")
        LegendDot(color = Color(0xFFF59E0B), label = "Blocked")
        LegendDot(color = Color(0xFFFF2E4D), label = "Off Target")
        Text(text = "Size = xG", color = Color(0xFF94A3B8), fontSize = 10.sp, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun ShotMobileStepperRow(
    shots: List<ShotEventDto>,
    selectedShot: ShotEventDto?,
    onSelectShot: (ShotEventDto) -> Unit,
) {
    val currentIndex = shots.indexOfFirst { it.id == selectedShot?.id }.takeIf { it >= 0 } ?: 0
    Column(verticalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            StepperButton(
                label = "< Prev",
                enabled = currentIndex > 0,
                onClick = { onSelectShot(shots[currentIndex - 1]) },
            )
            Text(
                text = "Shot ${currentIndex + 1} / ${shots.size}",
                color = Color(0xFFCBD5E1),
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
            )
            StepperButton(
                label = "Next >",
                enabled = currentIndex < shots.lastIndex,
                onClick = { onSelectShot(shots[currentIndex + 1]) },
            )
        }
        LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp), contentPadding = PaddingValues(vertical = 2.dp)) {
            items(shots, key = { it.id }) { shot ->
                val isSelected = shot.id == selectedShot?.id
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = if (isSelected) Color(0xFFDFFF00) else Color(0xFF1E293B),
                    modifier = Modifier.minimumInteractiveComponentSize().clickable { onSelectShot(shot) },
                ) {
                    Text(
                        text = "${shot.clock} ${shot.player.substringAfterLast(' ').ifBlank { "Shot" }}",
                        color = if (isSelected) Color(0xFF0A0A0C) else Color.White,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                    )
                }
            }
        }
    }
}

@Composable
private fun StepperButton(label: String, enabled: Boolean, onClick: () -> Unit) {
    Surface(
        shape = RoundedCornerShape(8.dp),
        color = if (enabled) Color(0xFF1E293B) else Color(0xFF121316),
        border = BorderStroke(1.dp, Color.White.copy(alpha = if (enabled) 0.14f else 0.05f)),
        modifier = Modifier.minimumInteractiveComponentSize().clickable(enabled = enabled, onClick = onClick),
    ) {
        Text(
            text = label,
            color = if (enabled) Color.White else Color(0xFF475569),
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
        )
    }
}

@Composable
private fun HeatmapLegendAndFilterRow(
    heatmapSide: String,
    onSelectHeatmapSide: (String) -> Unit,
    points: List<HeatmapPointDto>,
    homeTeam: String,
    awayTeam: String,
) {
    val total = points.size.coerceAtLeast(1)
    val ownPct = ((points.count { it.x < 33.4 }.toDouble() / total) * 100.0).roundToInt()
    val midPct = ((points.count { it.x in 33.4..66.6 }.toDouble() / total) * 100.0).roundToInt()
    val finalPct = (100 - ownPct - midPct).coerceAtLeast(0)
    Column(verticalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth()) {
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
            listOf("ALL" to "All", "HOME" to homeTeam.substringBefore(' '), "AWAY" to awayTeam.substringBefore(' ')).forEach { (key, label) ->
                val selected = heatmapSide == key
                Surface(
                    shape = RoundedCornerShape(6.dp),
                    color = if (selected) Color(0xFFDFFF00) else Color(0xFF1E293B),
                    modifier = Modifier.clickable { onSelectHeatmapSide(key) },
                ) {
                    Text(
                        text = label.ifBlank { key },
                        color = if (selected) Color(0xFF0A0A0C) else Color.White,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                    )
                }
            }
        }
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(text = "Action Density:", color = Color(0xFF94A3B8), fontSize = 10.sp, fontWeight = FontWeight.SemiBold)
                LegendDot(color = Color(0xFF10B981), label = "Low")
                LegendDot(color = Color(0xFFF59E0B), label = "Med")
                LegendDot(color = Color(0xFFEF4444), label = "High")
            }
            Text(text = "3rds: $ownPct% / $midPct% / $finalPct%", color = Color(0xFFCBD5E1), fontSize = 10.sp, fontWeight = FontWeight.Bold)
        }
    }
}

@Composable
private fun ZoneControlLegendRow(
    homeTeam: String,
    awayTeam: String,
    homeColor: Color,
    awayColor: Color,
    zoneControl: ZoneControlDto,
) {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
            LegendDot(color = homeColor, label = homeTeam.substringBefore(' '))
            LegendDot(color = awayColor, label = awayTeam.substringBefore(' '))
        }
        Text(
            text = "Zone 14: ${zoneControl.zone14HomePct.roundToInt()}% - ${zoneControl.zone14AwayPct.roundToInt()}%",
            color = Color(0xFFDFFF00),
            fontSize = 10.sp,
            fontWeight = FontWeight.Bold,
        )
    }
}

@Composable
private fun LegendDot(color: Color, label: String) {
    Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(modifier = Modifier.size(8.dp).background(color, CircleShape))
        Text(text = label, color = Color(0xFFCBD5E1), fontSize = 10.sp, fontWeight = FontWeight.SemiBold)
    }
}
