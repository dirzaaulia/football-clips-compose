package com.dirzaaulia.footballclips.ui.home

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.dirzaaulia.footballclips.data.billing.CustomerInfoModel
import com.dirzaaulia.footballclips.data.model.remote.Profile
import com.dirzaaulia.footballclips.ui.components.developer.DeveloperOptionsBottomSheet
import com.dirzaaulia.footballclips.ui.components.filter.FilterBottomSheet
import com.dirzaaulia.footballclips.ui.components.paywall.PaywallBottomSheet

@Composable
internal fun HomeScreenDialogs(
    showPaywall: Boolean,
    showFilterSheet: Boolean,
    showDevScreen: Boolean,
    isPremium: Boolean,
    profile: Profile?,
    customerInfo: CustomerInfoModel?,
    offerings: Any?,
    offeringsError: String? = null,
    isBillingLoading: Boolean,
    filterState: FilterState,
    isLoadingMore: Boolean,
    isDebugPremium: Boolean,
    isForceNonPremium: Boolean,
    viewModel: HomeViewModel,
    onSignIn: () -> Unit,
    onDismissPaywall: () -> Unit,
    onDismissFilter: () -> Unit,
    onDismissDev: () -> Unit
) {
    if (showPaywall) {
        val billingStatusMessage by viewModel.billingStatusMessage.collectAsStateWithLifecycle()
        PaywallBottomSheet(
            isPremium = isPremium,
            profile = profile,
            customerInfo = customerInfo,
            offerings = offerings,
            offeringsError = offeringsError,
            billingStatusMessage = billingStatusMessage,
            isLoading = isBillingLoading,
            onSignInClick = onSignIn,
            onPurchaseClick = { rcPackage -> viewModel.purchasePackage(rcPackage) },
            onRestoreClick = { viewModel.restorePurchases() },
            onRetryOfferings = { viewModel.retryOfferings() },
            onSignOutClick = { viewModel.signOut() },
            onDismiss = {
                viewModel.clearBillingStatus()
                onDismissPaywall()
            },
        )
    }

    if (showFilterSheet) {
        FilterBottomSheet(
            state = filterState,
            onSearchQueryChanged = viewModel::onSearchQueryChanged,
            onLeagueToggle = viewModel::toggleLeague,
            onReset = viewModel::resetFilters,
            onApply = {
                viewModel.applyFilters()
                onDismissFilter()
            },
            onDismiss = onDismissFilter
        )
    }

    if (showDevScreen) {
        DeveloperOptionsBottomSheet(
            isDebugPremium = isDebugPremium,
            onToggleDebugPremium = { enabled -> viewModel.setDebugPremium(enabled) },
            isForceNonPremium = isForceNonPremium,
            onToggleForceNonPremium = { enabled -> viewModel.setForceNonPremium(enabled) },
            onOpenAdInspector = { viewModel.openAdInspector() },
            onDismiss = onDismissDev
        )
    }
}
