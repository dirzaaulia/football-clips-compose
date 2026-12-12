package com.dirzaaulia.footballclips.data.billing

import android.content.Context
import com.dirzaaulia.footballclips.data.analytics.AppAnalytics
import com.dirzaaulia.footballclips.ui.theme.AppBrand
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * Production Android implementation of [BillingManager] backed by [PurchasesGateway].
 */
class AndroidBillingManager(
    @Suppress("unused") private val context: Context,
    private val analytics: AppAnalytics? = null,
    private val gateway: PurchasesGateway = RevenueCatPurchasesGateway(),
) : BillingManager {

    private val _isPremium = MutableStateFlow(false)
    override val isPremium: StateFlow<Boolean> = _isPremium.asStateFlow()

    private val _offerings = MutableStateFlow<Any?>(null)
    override val offerings: StateFlow<Any?> = _offerings.asStateFlow()

    private val _offeringsError = MutableStateFlow<String?>(null)
    override val offeringsError: StateFlow<String?> = _offeringsError.asStateFlow()

    private val _customerInfo = MutableStateFlow<CustomerInfoModel?>(null)
    override val customerInfo: StateFlow<CustomerInfoModel?> = _customerInfo.asStateFlow()

    private val _isLoading = MutableStateFlow(false)
    override val isLoading: StateFlow<Boolean> = _isLoading.asStateFlow()

    private val _errorEvent = MutableSharedFlow<String>(extraBufferCapacity = 8)
    override val errorEvent: SharedFlow<String> = _errorEvent.asSharedFlow()

    private val _messageEvent = MutableSharedFlow<String>(extraBufferCapacity = 8)
    override val messageEvent: SharedFlow<String> = _messageEvent.asSharedFlow()

    init {
        if (gateway.isConfigured) {
            gateway.setCustomerInfoListener { snapshot -> updatePremiumStatus(snapshot) }
            gateway.getCustomerInfo(
                onSuccess = { snapshot -> updatePremiumStatus(snapshot) },
                onError = { err -> sendError("Could not check subscription status: ${err.message}") },
            )
            loadOfferings()
        }
    }

    override fun identify(userId: String) {
        if (!gateway.isConfigured) return
        if (gateway.currentAppUserId == userId && !gateway.isAnonymous) return
        _isLoading.value = true
        gateway.logIn(
            userId = userId,
            onSuccess = { snapshot ->
                updatePremiumStatus(snapshot)
                _isLoading.value = false
                syncPurchases()
            },
            onError = { err ->
                sendError("Billing login failed: ${err.message}")
                _isLoading.value = false
            },
        )
    }

    override fun logOut() {
        if (!gateway.isConfigured || gateway.isAnonymous) return
        gateway.logOut(
            onSuccess = { snapshot -> updatePremiumStatus(snapshot) },
            onError = { err -> sendError("Billing logout error: ${err.message}") },
        )
    }

    override fun retryLoadOfferings() = loadOfferings()

    private fun updatePremiumStatus(snapshot: BillingCustomerSnapshot) {
        val isActive = snapshot.hasRemoveAdsEntitlement || snapshot.hasAnyActiveEntitlement
        _isPremium.value = isActive
        _customerInfo.value = CustomerInfoModel(
            platform = "Google Play Store",
            userId = snapshot.appUserId,
            isActive = isActive,
            isAnonymous = snapshot.isAnonymous,
        )
    }

    private fun loadOfferings() {
        if (!gateway.isConfigured) {
            _offeringsError.value = "Billing SDK is not configured."
            analytics?.trackPaywallOfferingsFailed("NOT_CONFIGURED", "Billing SDK not configured")
            return
        }
        _offeringsError.value = null
        gateway.getOfferings(
            onSuccess = { snapshot ->
                _offerings.value = snapshot.rawOfferings
                _offeringsError.value = null
                analytics?.trackPaywallOfferingsLoaded(
                    packageCount = snapshot.packageCount,
                    productId = snapshot.primaryProductId,
                    price = snapshot.primaryPrice,
                )
            },
            onError = { err ->
                _offeringsError.value = err.message
                analytics?.trackPaywallOfferingsFailed(err.codeName, err.message)
                sendError("Failed to load in-app packages: ${err.message}")
            },
        )
    }

    override fun purchasePackage(packageToPurchase: Any, onComplete: ((Boolean) -> Unit)?) {
        executePackagePurchase(packageToPurchase = packageToPurchase, isTip = false, onComplete = onComplete)
    }

    override fun purchaseTipPackage(packageToPurchase: Any, onComplete: ((Boolean) -> Unit)?) {
        executePackagePurchase(packageToPurchase = packageToPurchase, isTip = true, onComplete = onComplete)
    }

    private fun executePackagePurchase(
        packageToPurchase: Any,
        isTip: Boolean,
        onComplete: ((Boolean) -> Unit)?,
    ) {
        val pkgInfo = resolveReadyPackageInfo(packageToPurchase, onComplete) ?: return
        val activity = gateway.currentActivity() ?: run {
            sendError("Unable to open Google Play Store. App window not ready.")
            onComplete?.invoke(false)
            return
        }
        _isLoading.value = true
        analytics?.trackPurchaseAttempt(pkgInfo.productId, pkgInfo.formattedPrice, !gateway.isAnonymous)
        gateway.purchase(
            activity = activity,
            packageInfo = pkgInfo,
            onCompleted = { snapshot -> handlePurchaseCompleted(snapshot, pkgInfo, isTip, onComplete) },
            onError = { err, cancelled -> handlePurchaseFailed(pkgInfo, err, cancelled, onComplete) },
        )
    }

    private fun resolveReadyPackageInfo(packageToPurchase: Any, onComplete: ((Boolean) -> Unit)?): BillingPackageInfo? {
        if (!gateway.isConfigured) {
            onComplete?.invoke(false)
            return null
        }
        return gateway.extractPackageInfo(packageToPurchase) ?: run {
            sendError("Invalid purchase package selected. Please try again.")
            onComplete?.invoke(false)
            null
        }
    }

    private fun handlePurchaseCompleted(
        snapshot: BillingCustomerSnapshot,
        pkgInfo: BillingPackageInfo,
        isTip: Boolean,
        onComplete: ((Boolean) -> Unit)?,
    ) {
        updatePremiumStatus(snapshot)
        sendMessage(
            if (isTip) {
                "Thank you for supporting independent ${AppBrand.FULL_NAME} development!"
            } else {
                "Purchase completed successfully! Premium features unlocked."
            },
        )
        _isLoading.value = false
        analytics?.trackPurchaseSuccess(productId = pkgInfo.productId, isSignedIn = !snapshot.isAnonymous)
        val isActive = snapshot.hasRemoveAdsEntitlement || snapshot.hasAnyActiveEntitlement
        onComplete?.invoke(if (isTip) true else isActive)
    }

    private fun handlePurchaseFailed(
        pkgInfo: BillingPackageInfo,
        err: BillingErrorInfo,
        userCancelled: Boolean,
        onComplete: ((Boolean) -> Unit)?,
    ) {
        if (userCancelled) {
            analytics?.trackPurchaseCancelled(pkgInfo.productId)
            sendMessage("Purchase was cancelled.")
        } else {
            analytics?.trackPurchaseFailed(pkgInfo.productId, err.codeName, err.message)
            sendError("Purchase failed: ${err.message}")
        }
        _isLoading.value = false
        onComplete?.invoke(false)
    }

    override fun restorePurchases(onComplete: ((Boolean) -> Unit)?) {
        if (!gateway.isConfigured) {
            onComplete?.invoke(false)
            return
        }
        _isLoading.value = true
        analytics?.trackRestoreAttempt()
        gateway.restorePurchases(
            onSuccess = { snapshot ->
                updatePremiumStatus(snapshot)
                val isPrem = _isPremium.value
                analytics?.trackRestoreResult(restored = isPrem)
                sendMessage(
                    if (isPrem) {
                        "Purchases restored successfully! Premium access is active."
                    } else {
                        "No active purchases or subscriptions found on this Google Play account."
                    },
                )
                _isLoading.value = false
                onComplete?.invoke(isPrem)
            },
            onError = { err ->
                analytics?.trackRestoreResult(restored = false, errorMessage = err.message)
                sendError("Restore failed: ${err.message}")
                _isLoading.value = false
                onComplete?.invoke(false)
            },
        )
    }

    override fun syncPurchases(onComplete: ((Boolean) -> Unit)?) {
        if (!gateway.isConfigured) {
            onComplete?.invoke(false)
            return
        }
        gateway.syncPurchases(
            onSuccess = { snapshot ->
                updatePremiumStatus(snapshot)
                onComplete?.invoke(_isPremium.value)
            },
            onError = { _ -> onComplete?.invoke(_isPremium.value) },
        )
    }

    private fun sendError(message: String) {
        _errorEvent.tryEmit(message)
    }

    private fun sendMessage(message: String) {
        _messageEvent.tryEmit(message)
    }
}
