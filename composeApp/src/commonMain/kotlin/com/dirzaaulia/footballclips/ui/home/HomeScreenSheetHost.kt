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
    showDevScreen: Boolean,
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
    isDebugPremium: Boolean,
    isForceNonPremium: Boolean,
    favoriteClubs: Set<String>,
    supportedClubs: List<SupportedClub>,
    isMerchandiseEnabled: Boolean,
    viewModel: HomeViewModel,
    onSignIn: () -> Unit,
    onDismissPaywall: () -> Unit,
    onDismissFilter: () -> Unit,
    onDismissDev: () -> Unit,
    onDismissMyClubs: () -> Unit,
    onDismissHub: () -> Unit,
    onNavigateToSettings: () -> Unit,
    onNavigateToStore: () -> Unit,
    onOpenPaywallFromHub: () -> Unit,
) {
    HomeScreenDialogs(
        showPaywall = showPaywall,
        showFilterSheet = showFilterSheet,
        showDevScreen = showDevScreen,
        isPremium = isPremium,
        profile = profile,
        customerInfo = customerInfo,
        offerings = offerings,
        offeringsError = offeringsError,
        isBillingLoading = isBillingLoading,
        filterState = filterState,
        isLoadingMore = isLoadingMore,
        isDebugPremium = isDebugPremium,
        isForceNonPremium = isForceNonPremium,
        viewModel = viewModel,
        onSignIn = onSignIn,
        onDismissPaywall = onDismissPaywall,
        onDismissFilter = onDismissFilter,
        onDismissDev = onDismissDev,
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
        QuickActionHubSheet(
            isPremium = isPremium,
            profile = profile,
            isDarkMode = isDark,
            isMerchandiseEnabled = isMerchandiseEnabled,
            onDismissRequest = onDismissHub,
            onNavigateToSettings = onNavigateToSettings,
            onNavigateToStore = onNavigateToStore,
            onShowPaywall = onOpenPaywallFromHub,
            onToggleDarkMode = { viewModel.setDarkMode(it) },
        )
    }
}
