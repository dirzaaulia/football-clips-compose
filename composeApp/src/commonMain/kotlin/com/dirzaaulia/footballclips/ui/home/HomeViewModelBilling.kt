package com.dirzaaulia.footballclips.ui.home

import androidx.lifecycle.viewModelScope
import com.dirzaaulia.footballclips.data.billing.BillingManager
import com.dirzaaulia.footballclips.data.local.PreferenceManager
import com.dirzaaulia.footballclips.data.repository.ProfilesRepository
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.firstOrNull
import kotlinx.coroutines.launch

fun HomeViewModel.signIn() = viewModelScope.launch { profilesRepository.signInWithGoogle() }

fun HomeViewModel.signOut() = viewModelScope.launch { profilesRepository.signOut() }

fun HomeViewModel.purchasePackage(pkg: Any) {
    _billingStatusMessage.value = null
    handlePurchasePackage(
        scope = viewModelScope,
        packageToPurchase = pkg,
        billingManager = billingManager,
        profilesRepository = profilesRepository,
        preferenceManager = preferenceManager,
    )
}

fun HomeViewModel.purchaseTipPackage(pkg: Any) {
    _billingStatusMessage.value = null
    billingManager.purchaseTipPackage(pkg)
}

fun HomeViewModel.retryOfferings() {
    _billingStatusMessage.value = null
    billingManager.retryLoadOfferings()
}

fun HomeViewModel.restorePurchases() {
    _billingStatusMessage.value = null
    handleRestorePurchases(
        scope = viewModelScope,
        billingManager = billingManager,
        profilesRepository = profilesRepository,
        preferenceManager = preferenceManager,
    ) {
        viewModelScope.launch { _errorMessage.emit(it) }
    }
}

fun HomeViewModel.clearBillingStatus() {
    _billingStatusMessage.value = null
}

internal fun handlePurchasePackage(
    scope: CoroutineScope,
    packageToPurchase: Any,
    billingManager: BillingManager,
    profilesRepository: ProfilesRepository,
    preferenceManager: PreferenceManager? = null,
) {
    billingManager.purchasePackage(packageToPurchase) { isSuccess ->
        if (isSuccess) {
            scope.launch {
                preferenceManager?.setAdsRemoved(true)
                val profile = profilesRepository.profile.firstOrNull()
                if (profile != null) {
                    profilesRepository.updatePremiumStatus(true)
                }
            }
        }
    }
}

internal fun handleRestorePurchases(
    scope: CoroutineScope,
    billingManager: BillingManager,
    profilesRepository: ProfilesRepository,
    preferenceManager: PreferenceManager? = null,
    onError: suspend (String) -> Unit,
) {
    billingManager.restorePurchases { isRestoredPremium ->
        if (isRestoredPremium) {
            scope.launch {
                preferenceManager?.setAdsRemoved(true)
                val profile = profilesRepository.profile.firstOrNull()
                if (profile != null) {
                    profilesRepository.updatePremiumStatus(true)
                } else {
                    onError(
                        "Purchases restored on Google Play! Sign in with Google to sync your Premium status across all platforms.",
                    )
                }
            }
        }
    }
}
