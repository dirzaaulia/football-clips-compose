package com.dirzaaulia.footballclips.ui.adaptive

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavHostController
import com.dirzaaulia.footballclips.ui.components.hub.QuickActionHubSheet
import com.dirzaaulia.footballclips.ui.components.paywall.PaywallBottomSheet
import com.dirzaaulia.footballclips.ui.home.HomeViewModel
import com.dirzaaulia.footballclips.ui.home.clearBillingStatus
import com.dirzaaulia.footballclips.ui.home.purchasePackage
import com.dirzaaulia.footballclips.ui.home.restorePurchases
import com.dirzaaulia.footballclips.ui.home.retryOfferings
import com.dirzaaulia.footballclips.ui.home.setDarkMode
import com.dirzaaulia.footballclips.ui.home.setSpoilerFreePreference
import com.dirzaaulia.footballclips.ui.home.setVerifyingAuth
import com.dirzaaulia.footballclips.ui.home.signIn
import com.dirzaaulia.footballclips.ui.home.signOut
import com.dirzaaulia.footballclips.ui.navigation.NavDestination

@Composable
internal fun AdaptiveSharedHubSheets(
    navController: NavHostController,
    homeViewModel: HomeViewModel,
    showHubSheet: Boolean,
    showPaywall: Boolean,
    onDismissHub: () -> Unit,
    onOpenMyClubs: () -> Unit,
    onOpenPaywallFromHub: () -> Unit,
    onDismissPaywall: () -> Unit,
) {
    val isPremium by homeViewModel.isPremium.collectAsStateWithLifecycle()
    val profile by homeViewModel.currentUserProfile.collectAsStateWithLifecycle(initialValue = null)
    if (showHubSheet) {
        AdaptiveHubSheetHost(
            navController = navController,
            homeViewModel = homeViewModel,
            isPremium = isPremium,
            profile = profile,
            onDismissHub = onDismissHub,
            onOpenMyClubs = onOpenMyClubs,
            onOpenPaywallFromHub = onOpenPaywallFromHub,
        )
    }
    if (showPaywall) {
        AdaptivePaywallSheetHost(
            homeViewModel = homeViewModel,
            isPremium = isPremium,
            profile = profile,
            onDismissPaywall = onDismissPaywall,
        )
    }
}

@Composable
private fun AdaptiveHubSheetHost(
    navController: NavHostController,
    homeViewModel: HomeViewModel,
    isPremium: Boolean,
    profile: com.dirzaaulia.footballclips.data.model.remote.Profile?,
    onDismissHub: () -> Unit,
    onOpenMyClubs: () -> Unit,
    onOpenPaywallFromHub: () -> Unit,
) {
    val isDarkMode by homeViewModel.isDarkMode.collectAsStateWithLifecycle()
    val isSpoilerFree by homeViewModel.isSpoilerFreeMode.collectAsStateWithLifecycle()
    val isMerchandiseEnabled by homeViewModel.isMerchandiseEnabled.collectAsStateWithLifecycle()
    val favoriteClubs by homeViewModel.favoriteClubs.collectAsStateWithLifecycle()
    QuickActionHubSheet(
        isPremium = isPremium,
        profile = profile,
        isDarkMode = isDarkMode,
        isMerchandiseEnabled = isMerchandiseEnabled,
        favoriteClubsCount = favoriteClubs.size,
        onOpenMyClubs = onOpenMyClubs,
        isSpoilerFreeMode = isSpoilerFree,
        onToggleSpoilerFree = { homeViewModel.setSpoilerFreePreference(it) },
        onDismissRequest = onDismissHub,
        onNavigateToSettings = { navController.navigate(NavDestination.Info.route) },
        onNavigateToStore = { navController.navigate(NavDestination.Store.route) },
        onShowPaywall = onOpenPaywallFromHub,
        onToggleDarkMode = { homeViewModel.setDarkMode(it) },
    )
}

@Composable
internal fun AdaptivePaywallSheetHost(
    homeViewModel: HomeViewModel,
    isPremium: Boolean,
    profile: com.dirzaaulia.footballclips.data.model.remote.Profile?,
    onDismissPaywall: () -> Unit,
) {
    val customerInfo by homeViewModel.customerInfo.collectAsStateWithLifecycle(initialValue = null)
    val offerings by homeViewModel.offerings.collectAsStateWithLifecycle()
    val offeringsError by homeViewModel.offeringsError.collectAsStateWithLifecycle()
    val isBillingLoading by homeViewModel.isBillingLoading.collectAsStateWithLifecycle()
    val billingStatusMessage by homeViewModel.billingStatusMessage.collectAsStateWithLifecycle()
    PaywallBottomSheet(
        isPremium = isPremium,
        profile = profile,
        customerInfo = customerInfo,
        offerings = offerings,
        offeringsError = offeringsError,
        billingStatusMessage = billingStatusMessage,
        isLoading = isBillingLoading,
        onSignInClick = { homeViewModel.setVerifyingAuth(true); homeViewModel.signIn() },
        onPurchaseClick = { pkg -> homeViewModel.purchasePackage(pkg) },
        onRestoreClick = { homeViewModel.restorePurchases() },
        onRetryOfferings = { homeViewModel.retryOfferings() },
        onSignOutClick = { homeViewModel.signOut() },
        onDismiss = {
            homeViewModel.clearBillingStatus()
            onDismissPaywall()
        },
    )
}
