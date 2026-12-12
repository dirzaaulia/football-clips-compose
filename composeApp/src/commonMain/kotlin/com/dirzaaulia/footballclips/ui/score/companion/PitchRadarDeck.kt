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
    onUpgradeToPro: (() -> Unit)? = null,
    selectedMinuteOverride: Int? = null,
    onMinuteChange: ((Int) -> Unit)? = null,
) {
    val state = rememberPitchRadarDeckState(plays, tactics, selectedMinuteOverride, onMinuteChange, onPlaySelected)
    val (hColor, aColor) = resolveDistinctTeamColors(homeColor, awayColor)
    PitchRadarDeckColumn(
        state = state,
        tactics = tactics,
        homeTeam = homeTeam,
        awayTeam = awayTeam,
        hColor = hColor,
        aColor = aColor,
        isProLabUnlocked = isProLabUnlocked,
        onUpgradeToPro = onUpgradeToPro,
        modifier = modifier,
    )
}

@Composable
private fun PitchRadarDeckColumn(
    state: PitchRadarDeckState,
    tactics: MatchTacticsDto?,
    homeTeam: String,
    awayTeam: String,
    hColor: Color,
    aColor: Color,
    isProLabUnlocked: Boolean,
    onUpgradeToPro: (() -> Unit)?,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier.fillMaxWidth().background(Color(0xFF121316), RoundedCornerShape(16.dp)).padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        PitchDeckHeader(dataTier = tactics?.dataTier)
        if (state.availableModes.size > 1) PitchModeSelector(state.activeMode, state.availableModes, state.onSelectMode)
        PitchSubControlsRow(
            state.activeMode, state.selectedCategory, state.onSelectCategory,
            state.shotFilter, state.onSelectShotFilter, state.passSide, state.onSelectPassSide, homeTeam, awayTeam,
        )
        if (state.availableModes.isNotEmpty()) {
            PitchRadarDeckCanvasBlock(
                state.filteredPlays, state.selectedPlay, hColor, aColor, state.onSelectPlay,
                state.activeMode, tactics, state.filteredShots, state.filteredHeatmap,
                state.passSide, state.selectedShot, state.onSelectShot,
                state.selectedPassNode, state.onSelectPassNode, homeTeam, awayTeam, isProLabUnlocked,
            )
            PitchModeLegendSection(
                state.activeMode, state.filteredShots, state.selectedShot, state.onSelectShot,
                state.heatmapSide, state.onSelectHeatmapSide, state.filteredHeatmap,
                tactics?.zoneControl, homeTeam, awayTeam, hColor, aColor,
            )
        }
        PitchTimeScrubber(state.currentMinute, state.isPlaying, state.onTogglePlay, state.onReset, state.onMinuteChange)
        PitchFooterSection(state.activeMode, state.selectedPlay, state.selectedShot, state.selectedPassNode, state.passSide, tactics, hColor, aColor, isProLabUnlocked, onUpgradeToPro)
    }
}

internal fun resolveAvailablePitchModes(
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
internal fun PitchReplayPlaybackEffect(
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
