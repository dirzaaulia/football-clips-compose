package com.dirzaaulia.footballclips.ui.home

import androidx.compose.runtime.Composable
import com.dirzaaulia.footballclips.ui.components.common.UnifiedScreenTopBar

@Composable
internal fun HomeScreenTopBar(
    isWeb: Boolean,
    isLandscape: Boolean = false,
    isPremium: Boolean,
    favoriteClubsCount: Int = 0,
    selectedSeason: Int = 2026,
    onSeasonSelected: (Int) -> Unit = {},
    onShowMyClubs: () -> Unit = {},
    onShowPaywall: () -> Unit,
    isMerchandiseEnabled: Boolean = false,
    onNavigateToStore: () -> Unit = {},
    onNavigateToSettings: () -> Unit = {},
    onOpenHub: () -> Unit = {},
) {
    UnifiedScreenTopBar(
        title = "Highlights",
        isWeb = isWeb,
        isLandscape = isLandscape,
        isPremium = isPremium,
        selectedSeason = selectedSeason,
        onSeasonSelected = onSeasonSelected,
        onOpenHub = onOpenHub,
        onShowPaywall = onShowPaywall,
    )
}
