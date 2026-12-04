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
import com.dirzaaulia.footballclips.util.resolveDistinctTeamColors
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
    val availableModes = remember(tactics, plays) { resolveAvailablePitchModes(tactics, plays) }
    var selectedMode by rememberSaveable(tactics?.matchId) {
        mutableStateOf(availableModes.firstOrNull() ?: PitchViewMode.REPLAY)
    }
    val activeMode = selectedMode.takeIf { it in availableModes } ?: availableModes.firstOrNull() ?: PitchViewMode.REPLAY
    var passSide by rememberSaveable(tactics?.matchId) { mutableStateOf("home") }
    var heatmapSide by rememberSaveable(tactics?.matchId) { mutableStateOf("ALL") }
    var currentMinute by rememberSaveable(tactics?.matchId) { mutableStateOf(selectedMinuteOverride ?: 0) }
    LaunchedEffect(selectedMinuteOverride) {
        selectedMinuteOverride?.let { currentMinute = it.coerceIn(0, 120) }
    }
    var isPlaying by remember { mutableStateOf(false) }
    PitchReplayPlaybackEffect(
        isPlaying = isPlaying,
        currentMinute = currentMinute,
        onAdvance = { next ->
            currentMinute = next
            onMinuteChange?.invoke(next)
        },
        onStop = { isPlaying = false },
    )

    var selectedCategory by rememberSaveable(tactics?.matchId) { mutableStateOf("ALL") }
    var shotFilter by rememberSaveable(tactics?.matchId) { mutableStateOf("ALL") }
    val filteredPlays = remember(plays, selectedCategory, currentMinute) {
        filterPlaysByCategory(plays, selectedCategory, currentMinute)
    }
    val filteredShots = remember(tactics?.shotMap, currentMinute, shotFilter) {
        filterShotsByOutcome(tactics?.shotMap.orEmpty(), currentMinute, shotFilter)
    }
    val filteredHeatmap = remember(tactics?.heatmapPoints, currentMinute, heatmapSide) {
        tactics?.heatmapPoints.orEmpty().filter { pt ->
            pt.minute <= currentMinute && (heatmapSide == "ALL" || pt.side.equals(heatmapSide, ignoreCase = true))
        }
    }
    var selectedPlay by remember(filteredPlays) { mutableStateOf(filteredPlays.lastOrNull()) }
    var selectedShot by remember(filteredShots) { mutableStateOf(filteredShots.lastOrNull()) }
    var selectedPassNode by remember(passSide, tactics?.matchId) { mutableStateOf<PassNodeDto?>(null) }
    val (hColor, aColor) = resolveDistinctTeamColors(homeColor, awayColor)

    Column(
        modifier = modifier.fillMaxWidth().background(Color(0xFF121316), RoundedCornerShape(16.dp)).padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        PitchDeckHeader(dataTier = tactics?.dataTier)
        if (availableModes.size > 1) {
            PitchModeSelector(
                selectedMode = activeMode,
                availableModes = availableModes,
                onSelectMode = { selectedMode = it },
            )
        }
        PitchSubControlsRow(
            selectedMode = activeMode,
            selectedCategory = selectedCategory,
            onSelectCategory = { selectedCategory = it },
            shotFilter = shotFilter,
            onSelectShotFilter = { shotFilter = it },
            passSide = passSide,
            onSelectPassSide = { passSide = it },
            homeTeam = homeTeam,
            awayTeam = awayTeam,
        )
        if (availableModes.isNotEmpty()) {
            PitchRadarDeckCanvasBlock(
                plays = filteredPlays,
                selectedPlay = selectedPlay,
                hColor = hColor,
                aColor = aColor,
                onSelectPlay = { selectedPlay = it; onPlaySelected?.invoke(it) },
                activeMode = activeMode,
                tactics = tactics,
                filteredShots = filteredShots,
                heatmapPoints = filteredHeatmap,
                passSide = passSide,
                selectedShot = selectedShot,
                onSelectShot = { selectedShot = it },
                selectedPassNode = selectedPassNode,
                onSelectPassNode = { selectedPassNode = it },
                homeTeam = homeTeam,
                awayTeam = awayTeam,
                isProLabUnlocked = isProLabUnlocked,
            )
            PitchModeLegendSection(
                activeMode = activeMode,
                shots = filteredShots,
                selectedShot = selectedShot,
                onSelectShot = { selectedShot = it },
                heatmapSide = heatmapSide,
                onSelectHeatmapSide = { heatmapSide = it },
                heatmapPoints = filteredHeatmap,
                zoneControl = tactics?.zoneControl,
                homeTeam = homeTeam,
                awayTeam = awayTeam,
                homeColor = hColor,
                awayColor = aColor,
            )
        }
        PitchTimeScrubber(
            currentMinute = currentMinute,
            isPlaying = isPlaying,
            onTogglePlay = { isPlaying = !isPlaying },
            onReset = { isPlaying = false; currentMinute = 0; onMinuteChange?.invoke(0) },
            onMinuteChange = { isPlaying = false; currentMinute = it; onMinuteChange?.invoke(it) },
        )
        PitchFooterSection(
            selectedMode = activeMode,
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

private fun resolveAvailablePitchModes(
    tactics: MatchTacticsDto?,
    plays: List<PitchPlay>,
): List<PitchViewMode> {
    val modes = mutableListOf<PitchViewMode>()
    if (tactics?.shotMap?.isNotEmpty() == true) modes.add(PitchViewMode.SHOTS)
    if ((tactics?.heatmapPoints?.size ?: 0) >= 10) modes.add(PitchViewMode.HEATMAP)
    val homePassesOk = tactics?.passNetwork?.home?.let {
        it.available && it.totalPassesAnalyzed >= 5 && it.nodes.size >= 3 && it.links.isNotEmpty()
    } == true
    val awayPassesOk = tactics?.passNetwork?.away?.let {
        it.available && it.totalPassesAnalyzed >= 5 && it.nodes.size >= 3 && it.links.isNotEmpty()
    } == true
    if (homePassesOk || awayPassesOk) {
        modes.add(PitchViewMode.PASSES)
    }
    val totalZoneEvents = tactics?.zoneControl?.cells?.sumOf { it.eventsCount } ?: 0
    if (tactics?.zoneControl?.available == true && totalZoneEvents >= 10) {
        modes.add(PitchViewMode.CONTROL)
    }
    if (plays.any { (it.xPercent ?: 0f) > 1f && (it.yPercent ?: 0f) > 1f }) {
        modes.add(PitchViewMode.REPLAY)
    }
    return modes
}

@Composable
private fun PitchRadarDeckCanvasBlock(
    plays: List<PitchPlay>,
    selectedPlay: PitchPlay?,
    hColor: Color,
    aColor: Color,
    onSelectPlay: (PitchPlay) -> Unit,
    activeMode: PitchViewMode,
    tactics: MatchTacticsDto?,
    filteredShots: List<com.dirzaaulia.footballclips.data.model.remote.ShotEventDto>,
    heatmapPoints: List<com.dirzaaulia.footballclips.data.model.remote.HeatmapPointDto>,
    passSide: String,
    selectedShot: com.dirzaaulia.footballclips.data.model.remote.ShotEventDto?,
    onSelectShot: (com.dirzaaulia.footballclips.data.model.remote.ShotEventDto) -> Unit,
    selectedPassNode: PassNodeDto?,
    onSelectPassNode: (PassNodeDto) -> Unit,
    homeTeam: String,
    awayTeam: String,
    isProLabUnlocked: Boolean,
) {
    PitchCanvas(
        plays = plays,
        selectedPlay = selectedPlay,
        homeColor = hColor,
        awayColor = aColor,
        onSelectPlay = onSelectPlay,
        viewMode = activeMode,
        tactics = tactics,
        tacticsShots = filteredShots,
        heatmapPoints = heatmapPoints,
        passNetworkSide = passSide,
        selectedShot = selectedShot,
        onSelectShot = onSelectShot,
        selectedPassNode = selectedPassNode,
        onSelectPassNode = onSelectPassNode,
        homeTeamName = homeTeam,
        awayTeamName = awayTeam,
        isProLabUnlocked = isProLabUnlocked,
        modifier = Modifier.fillMaxWidth().aspectRatio(1.54f),
    )
}

@Composable
private fun PitchReplayPlaybackEffect(
    isPlaying: Boolean,
    currentMinute: Int,
    onAdvance: (Int) -> Unit,
    onStop: () -> Unit,
) {
    LaunchedEffect(isPlaying) {
        if (!isPlaying) return@LaunchedEffect
        var minute = if (currentMinute >= 120) 0 else currentMinute
        if (minute == 0) onAdvance(0)
        while (isPlaying && minute < 120) {
            delay(300L)
            minute = (minute + 3).coerceAtMost(120)
            onAdvance(minute)
        }
        onStop()
    }
}
