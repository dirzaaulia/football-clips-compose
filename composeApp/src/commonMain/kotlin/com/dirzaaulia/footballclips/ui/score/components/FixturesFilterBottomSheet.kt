package com.dirzaaulia.footballclips.ui.score.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.BottomSheetDefaults
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.dirzaaulia.footballclips.data.model.remote.BigLeague
import com.dirzaaulia.footballclips.ui.adaptive.LocalIsBigScreen
import com.dirzaaulia.footballclips.ui.components.common.ModalSideSheet
import com.dirzaaulia.footballclips.ui.components.filter.LeagueDropdownSelector
import com.dirzaaulia.footballclips.ui.score.ArchiveSeasonIndicator
import com.dirzaaulia.footballclips.ui.score.CompactDateNavigator
import com.dirzaaulia.footballclips.ui.score.DateOption
import com.dirzaaulia.footballclips.ui.score.MatchStatusFilter

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FixturesFilterBottomSheet(
    dates: List<DateOption>,
    selectedDate: String?,
    onDateSelected: (String?) -> Unit,
    selectedSeason: Int,
    selectedStatusFilter: MatchStatusFilter,
    isLiveOnlyActive: Boolean,
    liveMatchCount: Int,
    onStatusFilterSelected: (MatchStatusFilter) -> Unit,
    selectedCompetitionId: String?,
    dynamicCompetitions: List<BigLeague>?,
    onLeagueSelected: (Int?, String?) -> Unit,
    isMyClubsActive: Boolean,
    favoriteClubsCount: Int,
    onToggleMyClubs: () -> Unit,
    onOpenMyClubsSheet: () -> Unit,
    onReset: () -> Unit,
    onDismiss: () -> Unit,
) {
    BoxWithConstraints {
        val isLandscape = maxHeight < 480.dp && maxWidth >= 480.dp
        val isBigScreen = LocalIsBigScreen.current || isLandscape
        val sheetWidth = if (isLandscape) maxWidth else 440.dp
        val content: @Composable () -> Unit = {
            FixturesFilterSheetContent(
                dates, selectedDate, onDateSelected, selectedSeason, selectedStatusFilter,
                isLiveOnlyActive, liveMatchCount, onStatusFilterSelected, selectedCompetitionId,
                dynamicCompetitions, onLeagueSelected, isMyClubsActive, favoriteClubsCount,
                onToggleMyClubs, { onDismiss(); onOpenMyClubsSheet() }, onReset, onDismiss,
            )
        }
        FixturesFilterSheetContainer(isBigScreen, sheetWidth, onDismiss, content)
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun FixturesFilterSheetContainer(
    isBigScreen: Boolean,
    sheetWidth: androidx.compose.ui.unit.Dp,
    onDismiss: () -> Unit,
    content: @Composable () -> Unit,
) {
    if (isBigScreen) {
        ModalSideSheet(onDismissRequest = onDismiss, sheetWidth = sheetWidth) { content() }
    } else {
        ModalBottomSheet(
            onDismissRequest = onDismiss,
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
            dragHandle = { BottomSheetDefaults.DragHandle() },
            containerColor = MaterialTheme.colorScheme.surface,
        ) { content() }
    }
}

@Composable
private fun FixturesFilterSheetContent(
    dates: List<DateOption>,
    selectedDate: String?,
    onDateSelected: (String?) -> Unit,
    selectedSeason: Int,
    selectedStatusFilter: MatchStatusFilter,
    isLiveOnlyActive: Boolean,
    liveMatchCount: Int,
    onStatusFilterSelected: (MatchStatusFilter) -> Unit,
    selectedCompetitionId: String?,
    dynamicCompetitions: List<BigLeague>?,
    onLeagueSelected: (Int?, String?) -> Unit,
    isMyClubsActive: Boolean,
    favoriteClubsCount: Int,
    onToggleMyClubs: () -> Unit,
    onOpenMyClubsSheet: () -> Unit,
    onReset: () -> Unit,
    onDismiss: () -> Unit,
) {
    Column(
        modifier = Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp).padding(bottom = 28.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        FixturesFilterSheetHeader(onReset = onReset, onDismiss = onDismiss)
        FixturesFilterSectionLabel("Match Status")
        CompactSegmentedStatusPill(selectedStatusFilter, isLiveOnlyActive, onStatusFilterSelected, fillWidth = true, liveMatchCount = liveMatchCount)
        FixturesFilterDateAndLeagueSection(
            dates, selectedDate, onDateSelected, selectedSeason, selectedCompetitionId,
            dynamicCompetitions, isMyClubsActive, onToggleMyClubs, onLeagueSelected,
        )
        FixturesMyClubsFilterRow(isMyClubsActive, favoriteClubsCount, onToggleMyClubs, onOpenMyClubsSheet)
        Spacer(modifier = Modifier.height(4.dp))
        Button(onClick = onDismiss, shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth().height(48.dp)) {
            Text("Apply Filters", fontWeight = FontWeight.Bold)
        }
    }
}

@Composable
private fun FixturesFilterDateAndLeagueSection(
    dates: List<DateOption>,
    selectedDate: String?,
    onDateSelected: (String?) -> Unit,
    selectedSeason: Int,
    selectedCompetitionId: String?,
    dynamicCompetitions: List<BigLeague>?,
    isMyClubsActive: Boolean,
    onToggleMyClubs: () -> Unit,
    onLeagueSelected: (Int?, String?) -> Unit,
) {
    FixturesFilterSectionLabel("Match Date")
    if (selectedSeason == 2026) {
        CompactDateNavigator(dates = dates, selectedDate = selectedDate, onDateSelected = onDateSelected, modifier = Modifier.fillMaxWidth())
    } else {
        ArchiveSeasonIndicator(season = selectedSeason, modifier = Modifier.fillMaxWidth())
    }
    FixturesFilterSectionLabel("Competition")
    LeagueDropdownSelector(
        selectedCompetitionId = if (isMyClubsActive) null else selectedCompetitionId,
        dynamicCompetitions = dynamicCompetitions,
        onLeagueSelected = { leagueId, compId ->
            if (isMyClubsActive) onToggleMyClubs()
            onLeagueSelected(leagueId, compId)
        },
        modifier = Modifier.fillMaxWidth(),
    )
}
