package com.dirzaaulia.footballclips.ui.score.companion

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.data.model.remote.MatchTacticsDto
import com.dirzaaulia.footballclips.domain.model.PitchPlay

enum class PitchViewMode { SHOTS, HEATMAP, PASSES, CONTROL, REPLAY }

@Composable
fun PitchRadarDeck(
    plays: List<PitchPlay>,
    homeColor: Color? = null,
    awayColor: Color? = null,
    modifier: Modifier = Modifier,
    onPlaySelected: ((PitchPlay) -> Unit)? = null,
    tactics: MatchTacticsDto? = null,
    homeTeam: String = "Home",
    awayTeam: String = "Away",
) {
    val defaultMode = if (tactics?.shotMap?.isNotEmpty() == true) PitchViewMode.SHOTS else PitchViewMode.REPLAY
    var selectedMode by remember(tactics?.matchId) { mutableStateOf(defaultMode) }
    var passSide by remember { mutableStateOf("home") }
    var currentMinute by remember { mutableStateOf(95) }
    var selectedCategory by remember { mutableStateOf("ALL") }
    val filteredPlays = remember(plays, selectedCategory, currentMinute) {
        filterPlaysByCategory(plays, selectedCategory, currentMinute)
    }
    var selectedPlay by remember(filteredPlays) { mutableStateOf(filteredPlays.lastOrNull()) }
    val hColor = homeColor ?: Color(0xFFDFFF00)
    val aColor = awayColor ?: Color(0xFF38BDF8)

    Column(
        modifier = modifier.fillMaxWidth().background(Color(0xFF121316), RoundedCornerShape(16.dp)).padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        PitchDeckHeader(dataTier = tactics?.dataTier)
        PitchModeSelector(selectedMode = selectedMode, onSelectMode = { selectedMode = it })
        PitchSubControlsRow(
            selectedMode = selectedMode,
            selectedCategory = selectedCategory,
            onSelectCategory = { selectedCategory = it },
            passSide = passSide,
            onSelectPassSide = { passSide = it },
            homeTeam = homeTeam,
            awayTeam = awayTeam,
        )
        PitchCanvas(
            plays = filteredPlays,
            selectedPlay = selectedPlay,
            homeColor = hColor,
            awayColor = aColor,
            onSelectPlay = { selectedPlay = it; onPlaySelected?.invoke(it) },
            viewMode = selectedMode,
            tactics = tactics,
            tacticsShots = tactics?.shotMap.orEmpty().filter { it.minute <= currentMinute },
            heatmapPoints = tactics?.heatmapPoints.orEmpty().filter { it.minute <= currentMinute },
            passNetworkSide = passSide,
            modifier = Modifier.fillMaxWidth().aspectRatio(1.54f),
        )
        PitchTimeScrubber(currentMinute = currentMinute, onMinuteChange = { currentMinute = it })
        selectedPlay?.let { p ->
            PitchActionBanner(
                playText = p.text.ifBlank { "${p.teamName.orEmpty()} ${p.typeText}" },
                clock = p.clock,
            )
        }
        tactics?.let {
            PitchTacticalMetricsRow(tactics = it, homeColor = hColor, awayColor = aColor)
            PitchTopRatingsStrip(ratings = it.playerRatings, homeColor = hColor, awayColor = aColor)
            PitchBriefCard(brief = it.aiTacticalBrief)
        }
    }
}

@Composable
private fun PitchModeSelector(
    selectedMode: PitchViewMode,
    onSelectMode: (PitchViewMode) -> Unit,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(5.dp),
    ) {
        PitchViewMode.entries.forEach { mode ->
            val label = when (mode) {
                PitchViewMode.SHOTS -> "Shots"
                PitchViewMode.HEATMAP -> "Heat"
                PitchViewMode.PASSES -> "Passes"
                PitchViewMode.CONTROL -> "Control"
                PitchViewMode.REPLAY -> "Replay"
            }
            val isSelected = mode == selectedMode
            Surface(
                shape = RoundedCornerShape(8.dp),
                color = if (isSelected) Color(0xFFDFFF00) else Color(0xFF1E293B),
                modifier = Modifier.weight(1f).clickable { onSelectMode(mode) },
            ) {
                Text(
                    text = label,
                    color = if (isSelected) Color(0xFF0A0A0C) else Color.White,
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Bold,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.padding(vertical = 6.dp),
                )
            }
        }
    }
}

@Composable
private fun PitchSubControlsRow(
    selectedMode: PitchViewMode,
    selectedCategory: String,
    onSelectCategory: (String) -> Unit,
    passSide: String,
    onSelectPassSide: (String) -> Unit,
    homeTeam: String,
    awayTeam: String,
) {
    when (selectedMode) {
        PitchViewMode.REPLAY -> PitchCategoryFilters(selectedCategory = selectedCategory, onSelect = onSelectCategory)
        PitchViewMode.PASSES -> Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            listOf("home" to homeTeam, "away" to awayTeam).forEach { (key, label) ->
                val selected = passSide == key
                Surface(
                    shape = RoundedCornerShape(6.dp),
                    color = if (selected) Color(0xFFDFFF00) else Color(0xFF1E293B),
                    modifier = Modifier.clickable { onSelectPassSide(key) },
                ) {
                    Text(
                        text = label.substringBefore(' '),
                        color = if (selected) Color(0xFF0A0A0C) else Color.White,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                    )
                }
            }
        }
        else -> Unit
    }
}

private fun filterPlaysByCategory(plays: List<PitchPlay>, cat: String, maxMinute: Int): List<PitchPlay> {
    val byMinute = plays.filter { (it.clock.filter(Char::isDigit).toIntOrNull() ?: 0) <= maxMinute }
    if (cat == "ALL") return byMinute
    return byMinute.filter { p ->
        when (cat) {
            "GOALS" -> p.isGoal
            "SHOTS" -> p.isShot
            "CARDS" -> p.isCard
            "CORNERS" -> p.isCorner
            "SUBS" -> p.isSub
            else -> true
        }
    }
}

@Composable
private fun PitchCategoryFilters(
    selectedCategory: String,
    onSelect: (String) -> Unit,
) {
    val categories = listOf("ALL", "GOALS", "SHOTS", "CARDS", "CORNERS", "SUBS")
    LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp), contentPadding = PaddingValues(bottom = 2.dp)) {
        items(categories, key = { it }) { cat ->
            val isSelected = cat == selectedCategory
            Surface(
                shape = RoundedCornerShape(6.dp),
                color = if (isSelected) Color(0xFFDFFF00) else Color(0xFF1E293B),
                modifier = Modifier.clickable { onSelect(cat) },
            ) {
                Text(
                    text = cat,
                    color = if (isSelected) Color(0xFF0A0A0C) else Color.White,
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                )
            }
        }
    }
}
