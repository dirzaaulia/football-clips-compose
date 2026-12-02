package com.dirzaaulia.footballclips.ui.score.companion

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.dirzaaulia.footballclips.data.model.remote.MatchTacticsDto
import com.dirzaaulia.footballclips.data.model.remote.PassNodeDto
import com.dirzaaulia.footballclips.domain.model.PitchPlay
import kotlinx.coroutines.delay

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
    isProLabUnlocked: Boolean = true,
    selectedMinuteOverride: Int? = null,
    onMinuteChange: ((Int) -> Unit)? = null,
) {
    val defaultMode = if (tactics?.shotMap?.isNotEmpty() == true) PitchViewMode.SHOTS else PitchViewMode.REPLAY
    var selectedMode by rememberSaveable(tactics?.matchId) { mutableStateOf(defaultMode) }
    var passSide by rememberSaveable(tactics?.matchId) { mutableStateOf("home") }
    var currentMinute by rememberSaveable(tactics?.matchId) { mutableStateOf(selectedMinuteOverride ?: 120) }
    LaunchedEffect(selectedMinuteOverride) {
        if (selectedMinuteOverride != null && selectedMinuteOverride != currentMinute) {
            currentMinute = selectedMinuteOverride.coerceIn(0, 120)
        }
    }
    var isPlaying by remember { mutableStateOf(false) }
    LaunchedEffect(isPlaying) {
        if (!isPlaying) return@LaunchedEffect
        if (currentMinute >= 120) currentMinute = 0
        while (isPlaying && currentMinute < 120) {
            delay(300L)
            currentMinute = (currentMinute + 3).coerceAtMost(120)
            onMinuteChange?.invoke(currentMinute)
        }
        isPlaying = false
    }

    var selectedCategory by rememberSaveable(tactics?.matchId) { mutableStateOf("ALL") }
    var shotFilter by rememberSaveable(tactics?.matchId) { mutableStateOf("ALL") }
    val filteredPlays = remember(plays, selectedCategory, currentMinute) {
        filterPlaysByCategory(plays, selectedCategory, currentMinute)
    }
    val filteredShots = remember(tactics?.shotMap, currentMinute, shotFilter) {
        filterShotsByOutcome(tactics?.shotMap.orEmpty(), currentMinute, shotFilter)
    }
    var selectedPlay by remember(filteredPlays) { mutableStateOf(filteredPlays.lastOrNull()) }
    var selectedShot by remember(filteredShots) { mutableStateOf(filteredShots.lastOrNull()) }
    var selectedPassNode by remember(passSide, tactics?.matchId) { mutableStateOf<PassNodeDto?>(null) }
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
            shotFilter = shotFilter,
            onSelectShotFilter = { shotFilter = it },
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
            tacticsShots = filteredShots,
            heatmapPoints = tactics?.heatmapPoints.orEmpty().filter { it.minute <= currentMinute },
            passNetworkSide = passSide,
            selectedShot = selectedShot,
            onSelectShot = { selectedShot = it },
            selectedPassNode = selectedPassNode,
            onSelectPassNode = { selectedPassNode = it },
            homeTeamName = homeTeam,
            awayTeamName = awayTeam,
            isProLabUnlocked = isProLabUnlocked,
            modifier = Modifier.fillMaxWidth().aspectRatio(1.54f),
        )
        PitchTimeScrubber(
            currentMinute = currentMinute,
            isPlaying = isPlaying,
            onTogglePlay = { isPlaying = !isPlaying },
            onReset = {
                isPlaying = false
                currentMinute = 120
                onMinuteChange?.invoke(120)
            },
            onMinuteChange = {
                isPlaying = false
                currentMinute = it
                onMinuteChange?.invoke(it)
            },
        )
        PitchFooterSection(
            selectedMode = selectedMode,
            selectedPlay = selectedPlay,
            selectedShot = selectedShot,
            selectedPassNode = selectedPassNode,
            passSide = passSide,
            tactics = tactics,
            hColor = hColor,
            aColor = aColor,
            isProLabUnlocked = isProLabUnlocked,
        )
    }
}
