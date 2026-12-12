package com.dirzaaulia.footballclips.ui.home

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.dirzaaulia.footballclips.data.billing.CustomerInfoModel
import com.dirzaaulia.footballclips.data.model.remote.Profile
import com.dirzaaulia.footballclips.data.model.remote.SupportedClub
import com.dirzaaulia.footballclips.ui.components.common.MyClubsBottomSheet
import com.dirzaaulia.footballclips.ui.components.hub.QuickActionHubSheet

@Composable
internal fun HomeScreenSheetHost(
    showPaywall: Boolean,
    showFilterSheet: Boolean,
    showMyClubsSheet: Boolean,
    showHubSheet: Boolean,
    isPremium: Boolean,
    profile: Profile?,
    customerInfo: CustomerInfoModel?,
    offerings: Any?,
    offeringsError: String?,
    isBillingLoading: Boolean,
    filterState: FilterState,
    isLoadingMore: Boolean,
    favoriteClubs: Set<String>,
    supportedClubs: List<SupportedClub>,
    isMerchandiseEnabled: Boolean,
    viewModel: HomeViewModel,
    onSignIn: () -> Unit,
    onDismissPaywall: () -> Unit,
    onDismissFilter: () -> Unit,
    onDismissMyClubs: () -> Unit,
    onDismissHub: () -> Unit,
    onNavigateToSettings: () -> Unit,
    onNavigateToStore: () -> Unit,
    onOpenPaywallFromHub: () -> Unit,
) {
    HomeScreenDialogs(
        showPaywall = showPaywall,
        showFilterSheet = showFilterSheet,
        isPremium = isPremium,
        profile = profile,
        customerInfo = customerInfo,
        offerings = offerings,
        offeringsError = offeringsError,
        isBillingLoading = isBillingLoading,
        filterState = filterState,
        isLoadingMore = isLoadingMore,
        viewModel = viewModel,
        onSignIn = onSignIn,
        onDismissPaywall = onDismissPaywall,
        onDismissFilter = onDismissFilter,
    )

    if (showMyClubsSheet) {
        val competitions by viewModel.competitions.collectAsStateWithLifecycle()
        val isPremium by viewModel.isPremium.collectAsStateWithLifecycle()
        MyClubsBottomSheet(
            selectedClubIds = favoriteClubs,
            onToggleClub = { viewModel.toggleFavoriteClub(it) },
            onDismissRequest = onDismissMyClubs,
            clubs = supportedClubs,
            competitions = competitions,
            isPremium = isPremium,
        )
    }

    if (showHubSheet) {
        val isDark by viewModel.isDarkMode.collectAsStateWithLifecycle()
        val isSpoilerFree by viewModel.isSpoilerFreeMode.collectAsStateWithLifecycle()
        QuickActionHubSheet(
            isPremium = isPremium,
            profile = profile,
            isDarkMode = isDark,
            isMerchandiseEnabled = isMerchandiseEnabled,
            favoriteClubsCount = favoriteClubs.size,
            onOpenMyClubs = { viewModel.setMyClubsSheetVisible(true) },
            isSpoilerFreeMode = isSpoilerFree,
            onToggleSpoilerFree = { viewModel.setSpoilerFreePreference(it) },
            onDismissRequest = onDismissHub,
            onNavigateToSettings = onNavigateToSettings,
            onNavigateToStore = onNavigateToStore,
            onShowPaywall = onOpenPaywallFromHub,
            onToggleDarkMode = { viewModel.setDarkMode(it) },
        )
    }
}
