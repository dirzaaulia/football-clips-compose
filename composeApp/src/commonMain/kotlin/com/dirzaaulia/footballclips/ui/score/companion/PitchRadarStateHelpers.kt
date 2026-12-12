package com.dirzaaulia.footballclips.ui.score.companion

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import com.dirzaaulia.footballclips.data.model.remote.HeatmapPointDto
import com.dirzaaulia.footballclips.data.model.remote.MatchTacticsDto
import com.dirzaaulia.footballclips.data.model.remote.PassNodeDto
import com.dirzaaulia.footballclips.data.model.remote.ShotEventDto
import com.dirzaaulia.footballclips.domain.model.PitchPlay

internal class PitchRadarDeckState(
    val availableModes: List<PitchViewMode>,
    val activeMode: PitchViewMode,
    val onSelectMode: (PitchViewMode) -> Unit,
    val passSide: String,
    val onSelectPassSide: (String) -> Unit,
    val heatmapSide: String,
    val onSelectHeatmapSide: (String) -> Unit,
    val currentMinute: Int,
    val isPlaying: Boolean,
    val onTogglePlay: () -> Unit,
    val onReset: () -> Unit,
    val onMinuteChange: (Int) -> Unit,
    val selectedCategory: String,
    val onSelectCategory: (String) -> Unit,
    val shotFilter: String,
    val onSelectShotFilter: (String) -> Unit,
    val filteredPlays: List<PitchPlay>,
    val filteredShots: List<ShotEventDto>,
    val filteredHeatmap: List<HeatmapPointDto>,
    val selectedPlay: PitchPlay?,
    val onSelectPlay: (PitchPlay) -> Unit,
    val selectedShot: ShotEventDto?,
    val onSelectShot: (ShotEventDto) -> Unit,
    val selectedPassNode: PassNodeDto?,
    val onSelectPassNode: (PassNodeDto?) -> Unit,
)

@Composable
internal fun rememberPitchRadarDeckState(
    plays: List<PitchPlay>,
    tactics: MatchTacticsDto?,
    selectedMinuteOverride: Int?,
    onMinuteChange: ((Int) -> Unit)?,
    onPlaySelected: ((PitchPlay) -> Unit)?,
): PitchRadarDeckState {
    val availableModes = remember(tactics, plays) { resolveAvailablePitchModes(tactics, plays) }
    var selectedMode by rememberSaveable(tactics?.matchId) { mutableStateOf(availableModes.firstOrNull() ?: PitchViewMode.REPLAY) }
    val activeMode = selectedMode.takeIf { it in availableModes } ?: availableModes.firstOrNull() ?: PitchViewMode.REPLAY
    var passSide by rememberSaveable(tactics?.matchId) { mutableStateOf("home") }
    var heatmapSide by rememberSaveable(tactics?.matchId) { mutableStateOf("ALL") }
    var currentMinute by rememberSaveable(tactics?.matchId) { mutableStateOf(selectedMinuteOverride ?: 0) }
    LaunchedEffect(selectedMinuteOverride) { selectedMinuteOverride?.let { currentMinute = it.coerceIn(0, 120) } }
    var isPlaying by remember { mutableStateOf(false) }
    PitchReplayPlaybackEffect(isPlaying, currentMinute, { currentMinute = it; onMinuteChange?.invoke(it) }, { isPlaying = false })
    var selectedCategory by rememberSaveable(tactics?.matchId) { mutableStateOf("ALL") }
    var shotFilter by rememberSaveable(tactics?.matchId) { mutableStateOf("ALL") }
    val filteredPlays = remember(plays, selectedCategory, currentMinute) { filterPlaysByCategory(plays, selectedCategory, currentMinute) }
    val filteredShots = remember(tactics?.shotMap, currentMinute, shotFilter) {
        filterShotsByOutcome(tactics?.shotMap.orEmpty(), currentMinute, shotFilter)
    }
    val filteredHeatmap = remember(tactics?.heatmapPoints, currentMinute, heatmapSide) {
        tactics?.heatmapPoints.orEmpty().filter { it.minute <= currentMinute && (heatmapSide == "ALL" || it.side.equals(heatmapSide, true)) }
    }
    var selectedPlay by remember(filteredPlays) { mutableStateOf(filteredPlays.lastOrNull()) }
    var selectedShot by remember(filteredShots) { mutableStateOf(filteredShots.lastOrNull()) }
    var selectedPassNode by remember(passSide, tactics?.matchId) { mutableStateOf<PassNodeDto?>(null) }
    return PitchRadarDeckState(
        availableModes, activeMode, { selectedMode = it }, passSide, { passSide = it }, heatmapSide, { heatmapSide = it },
        currentMinute, isPlaying, { isPlaying = !isPlaying },
        { isPlaying = false; currentMinute = 0; onMinuteChange?.invoke(0) },
        { isPlaying = false; currentMinute = it; onMinuteChange?.invoke(it) },
        selectedCategory, { selectedCategory = it }, shotFilter, { shotFilter = it },
        filteredPlays, filteredShots, filteredHeatmap,
        selectedPlay, { selectedPlay = it; onPlaySelected?.invoke(it) },
        selectedShot, { selectedShot = it }, selectedPassNode, { selectedPassNode = it },
    )
}
