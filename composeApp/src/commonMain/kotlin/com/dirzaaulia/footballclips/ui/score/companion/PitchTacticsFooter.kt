package com.dirzaaulia.footballclips.ui.score.companion

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.data.model.remote.AiTacticalBriefDto
import com.dirzaaulia.footballclips.data.model.remote.MatchTacticsDto
import com.dirzaaulia.footballclips.data.model.remote.PlayerRatingDto
import kotlin.math.roundToInt

@Composable
internal fun PitchTimeScrubber(
    currentMinute: Int,
    maxMinute: Int,
    isPlaying: Boolean,
    onTogglePlay: () -> Unit,
    onReset: () -> Unit,
    onMinuteChange: (Int) -> Unit,
) {
    val windowLabel = if (currentMinute >= maxMinute) "FT" else "0' - ${currentMinute}'"
    Column(modifier = Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(text = "Match Window", color = Color(0xFF94A3B8), fontSize = 11.sp, fontWeight = FontWeight.Bold)
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                ScrubberControlChip(label = if (isPlaying) "Pause" else "Play", highlighted = isPlaying, onClick = onTogglePlay)
                ScrubberControlChip(label = "Reset", highlighted = false, onClick = onReset)
                Text(text = windowLabel, color = Color(0xFFDFFF00), fontSize = 12.sp, fontWeight = FontWeight.Black)
            }
        }
        Slider(
            value = currentMinute.coerceIn(0, maxMinute).toFloat(),
            onValueChange = { onMinuteChange(it.roundToInt().coerceIn(0, maxMinute)) },
            valueRange = 0f..maxMinute.toFloat(),
            colors = SliderDefaults.colors(
                thumbColor = Color(0xFFDFFF00),
                activeTrackColor = Color(0xFFDFFF00),
                inactiveTrackColor = Color(0xFF1E293B),
            ),
            modifier = Modifier.fillMaxWidth(),
        )
    }
}

@Composable
private fun ScrubberControlChip(
    label: String,
    highlighted: Boolean,
    onClick: () -> Unit,
) {
    Surface(
        shape = RoundedCornerShape(6.dp),
        color = if (highlighted) Color(0xFFDFFF00) else Color(0xFF1E293B),
        modifier = Modifier.minimumInteractiveComponentSize().clickable(onClick = onClick),
    ) {
        Text(
            text = label,
            color = if (highlighted) Color(0xFF0A0A0C) else Color.White,
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
        )
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun ShotOutcomeFilters(
    selectedFilter: String,
    onSelect: (String) -> Unit,
) {
    FlowRow(
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        listOf("ALL" to "All Shots", "GOALS" to "Goals", "ON_TARGET" to "On Target", "OFF" to "Off/Blocked").forEach { (key, label) ->
            val selected = selectedFilter == key
            Surface(
                shape = RoundedCornerShape(6.dp),
                color = if (selected) Color(0xFFDFFF00) else Color(0xFF1E293B),
                modifier = Modifier.minimumInteractiveComponentSize().clickable { onSelect(key) },
            ) {
                Text(
                    text = label,
                    color = if (selected) Color(0xFF0A0A0C) else Color.White,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                )
            }
        }
    }
}

@Composable
internal fun PitchTacticalMetricsRow(
    tactics: MatchTacticsDto,
    homeColor: Color,
    awayColor: Color,
) {
    val xgLabel = if (tactics.xgSummary.isEstimated) "Est. xG" else "Shot Quality (xG)"
    val z14Text = if (tactics.zoneControl.available) {
        "${tactics.zoneControl.zone14HomePct.roundToInt()}% - ${tactics.zoneControl.zone14AwayPct.roundToInt()}%"
    } else {
        "N/A"
    }
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        MetricChipCard(title = xgLabel, value = "${formatOneDecimal(tactics.xgSummary.home)} - ${formatOneDecimal(tactics.xgSummary.away)}", accent = homeColor, modifier = Modifier.weight(1f))
        MetricChipCard(title = "Shots (On Target)", value = "${tactics.xgSummary.homeShots} (${tactics.xgSummary.homeOnTarget}) - ${tactics.xgSummary.awayShots} (${tactics.xgSummary.awayOnTarget})", accent = awayColor, modifier = Modifier.weight(1f))
        MetricChipCard(title = "Zone 14 Share", value = z14Text, accent = Color(0xFFDFFF00), modifier = Modifier.weight(1f))
    }
}

@Composable
private fun MetricChipCard(
    title: String,
    value: String,
    accent: Color,
    modifier: Modifier = Modifier,
) {
    Surface(
        shape = RoundedCornerShape(10.dp),
        color = Color(0xFF0A0A0C),
        border = BorderStroke(1.dp, Color.White.copy(alpha = 0.08f)),
        modifier = modifier,
    ) {
        Column(modifier = Modifier.padding(horizontal = 8.dp, vertical = 6.dp)) {
            Text(text = title, color = Color(0xFF94A3B8), fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(text = value, color = accent, fontSize = 11.sp, fontWeight = FontWeight.Black, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}

@Composable
internal fun PitchTopRatingsStrip(
    ratings: List<PlayerRatingDto>,
    homeColor: Color,
    awayColor: Color,
) {
    if (ratings.isEmpty()) return
    LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp), contentPadding = PaddingValues(vertical = 2.dp)) {
        items(ratings.take(6), key = { "${it.side}_${it.id}_${it.name}" }) { player ->
            val accent = if (player.side == "away") awayColor else homeColor
            Surface(shape = RoundedCornerShape(8.dp), color = Color(0xFF151820), border = BorderStroke(1.dp, accent.copy(alpha = 0.35f))) {
                Row(modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                    PitchRatingPill(rating = player.rating)
                    Text(text = player.name.substringAfterLast(' '), color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold, maxLines = 1)
                }
            }
        }
    }
}

@Composable
internal fun PitchBriefCard(brief: AiTacticalBriefDto) {
    if (brief.headline.isBlank() && brief.summary.isBlank()) return
    Surface(
        shape = RoundedCornerShape(10.dp),
        color = Color(0xFF0A0A0C),
        border = BorderStroke(1.dp, Color(0xFFDFFF00).copy(alpha = 0.25f)),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(text = brief.headline.ifBlank { "Match Summary" }, color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.ExtraBold)
            if (brief.summary.isNotBlank()) {
                Text(text = brief.summary, color = Color(0xFFCBD5E1), fontSize = 11.sp, lineHeight = 14.sp)
            }
        }
    }
}

internal fun formatOneDecimal(value: Double): String {
    val tenths = (value * 10.0).roundToInt()
    val whole = tenths / 10
    val frac = kotlin.math.abs(tenths % 10)
    return "$whole.$frac"
}

@Composable
internal fun PitchDeckHeader(dataTier: String?) {
    val tierLabel = when (dataTier) {
        "TIER_1_SPATIAL" -> "Pitch Map"
        "TIER_2_BOXSCORE" -> "Match Stats"
        else -> "Match Summary"
    }
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
        Text(text = "MATCH RADAR", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Black, letterSpacing = 0.5.sp)
        Surface(shape = RoundedCornerShape(6.dp), color = Color(0xFFDFFF00).copy(alpha = 0.12f), border = BorderStroke(1.dp, Color(0xFFDFFF00).copy(alpha = 0.35f))) {
            Text(text = tierLabel, color = Color(0xFFDFFF00), fontSize = 11.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp))
        }
    }
}

@Composable
internal fun PitchActionBanner(playText: String, clock: String) {
    Surface(shape = RoundedCornerShape(8.dp), color = Color(0xFF0A0A0C), modifier = Modifier.fillMaxWidth().minimumInteractiveComponentSize()) {
        Row(modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(text = clock, color = Color(0xFFDFFF00), fontSize = 12.sp, fontWeight = FontWeight.Bold)
            Text(text = playText, color = Color.White, fontSize = 11.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
        }
    }
}
