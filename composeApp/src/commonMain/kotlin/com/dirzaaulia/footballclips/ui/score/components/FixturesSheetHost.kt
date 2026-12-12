package com.dirzaaulia.footballclips.ui.score.components

import androidx.compose.runtime.Composable
import com.dirzaaulia.footballclips.data.model.remote.BigLeague
import com.dirzaaulia.footballclips.data.model.remote.SupportedClub
import com.dirzaaulia.footballclips.data.notification.NotificationPermissionState
import com.dirzaaulia.footballclips.ui.components.common.MyClubsBottomSheet
import com.dirzaaulia.footballclips.ui.components.notification.NotificationPermissionBottomSheet
import com.dirzaaulia.footballclips.ui.score.FixturesViewModel
import com.dirzaaulia.footballclips.ui.score.MatchStatusFilter
import com.dirzaaulia.footballclips.ui.score.selectCompetition
import com.dirzaaulia.footballclips.ui.score.selectDate

@Composable
internal fun FixturesSheetHost(
    viewModel: FixturesViewModel,
    showFilterSheet: Boolean,
    showMyClubsSheet: Boolean,
    showNotificationRationale: Boolean,
    permissionState: NotificationPermissionState,
    selectedDate: String?,
    selectedSeason: Int,
    selectedStatusFilter: MatchStatusFilter,
    isLiveOnlyActive: Boolean,
    liveMatchCount: Int,
    selectedCompetitionId: String?,
    dynamicCompetitions: List<BigLeague>,
    isMyClubsActive: Boolean,
    favoriteClubs: Set<String>,
    supportedClubs: List<SupportedClub>,
    isPro: Boolean,
    onOpenMyClubs: () -> Unit,
    onDismissMyClubs: () -> Unit,
    onShowNotificationRationale: () -> Unit,
    onDismissNotificationRationale: () -> Unit,
) {
    if (showFilterSheet) {
        FixturesFilterSheetHost(
            viewModel, selectedDate, selectedSeason, selectedStatusFilter,
            isLiveOnlyActive, liveMatchCount, selectedCompetitionId,
            dynamicCompetitions, isMyClubsActive, favoriteClubs.size, onOpenMyClubs,
        )
    }
    if (showMyClubsSheet) {
        FixturesMyClubsSheetHost(viewModel, permissionState, dynamicCompetitions, favoriteClubs, supportedClubs, isPro, onDismissMyClubs, onShowNotificationRationale)
    }
    NotificationPermissionBottomSheet(
        isVisible = showNotificationRationale,
        isPermanentlyDenied = permissionState.isPermanentlyDenied,
        onConfirm = { onDismissNotificationRationale(); permissionState.launchPermissionRequest() },
        onDismiss = onDismissNotificationRationale,
        onOpenSettings = { onDismissNotificationRationale(); permissionState.openSettings() },
    )
}

@Composable
private fun FixturesFilterSheetHost(
    viewModel: FixturesViewModel,
    selectedDate: String?,
    selectedSeason: Int,
    selectedStatusFilter: MatchStatusFilter,
    isLiveOnlyActive: Boolean,
    liveMatchCount: Int,
    selectedCompetitionId: String?,
    dynamicCompetitions: List<BigLeague>,
    isMyClubsActive: Boolean,
    favoriteClubsCount: Int,
    onOpenMyClubs: () -> Unit,
) {
    FixturesFilterBottomSheet(
        dates = viewModel.availableDates,
        selectedDate = selectedDate,
        onDateSelected = viewModel::selectDate,
        selectedSeason = selectedSeason,
        selectedStatusFilter = selectedStatusFilter,
        isLiveOnlyActive = isLiveOnlyActive,
        liveMatchCount = liveMatchCount,
        onStatusFilterSelected = viewModel::selectStatusFilter,
        selectedCompetitionId = selectedCompetitionId,
        dynamicCompetitions = dynamicCompetitions,
        onLeagueSelected = { _, compId -> viewModel.selectCompetition(compId) },
        isMyClubsActive = isMyClubsActive,
        favoriteClubsCount = favoriteClubsCount,
        onToggleMyClubs = { viewModel.toggleMyClubsFilter() },
        onOpenMyClubsSheet = onOpenMyClubs,
        onReset = {
            viewModel.selectDate(null)
            viewModel.selectCompetition(null)
            viewModel.selectStatusFilter(MatchStatusFilter.ALL)
            if (isMyClubsActive) viewModel.toggleMyClubsFilter()
        },
        onDismiss = { viewModel.setFilterSheetVisible(false) },
    )
}

@Composable
private fun FixturesMyClubsSheetHost(
    viewModel: FixturesViewModel,
    permissionState: NotificationPermissionState,
    dynamicCompetitions: List<BigLeague>,
    favoriteClubs: Set<String>,
    supportedClubs: List<SupportedClub>,
    isPro: Boolean,
    onDismissMyClubs: () -> Unit,
    onShowNotificationRationale: () -> Unit,
) {
    MyClubsBottomSheet(
        selectedClubIds = favoriteClubs,
        onToggleClub = { clubId ->
            val isAdding = !favoriteClubs.contains(clubId)
            viewModel.toggleFavoriteClub(clubId)
            if (isAdding && (isPro || favoriteClubs.size < 3) && !permissionState.hasPermission) {
                onShowNotificationRationale()
            }
        },
        onDismissRequest = onDismissMyClubs,
        clubs = supportedClubs,
        competitions = dynamicCompetitions,
        isPremium = isPro,
    )
}
