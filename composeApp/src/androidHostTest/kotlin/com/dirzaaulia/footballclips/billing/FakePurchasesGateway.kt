package com.dirzaaulia.footballclips.billing

import android.app.Activity
import com.dirzaaulia.footballclips.data.analytics.AppAnalytics
import com.dirzaaulia.footballclips.data.billing.BillingCustomerSnapshot
import com.dirzaaulia.footballclips.data.billing.BillingErrorInfo
import com.dirzaaulia.footballclips.data.billing.BillingOfferingSnapshot
import com.dirzaaulia.footballclips.data.billing.BillingPackageInfo
import com.dirzaaulia.footballclips.data.billing.PurchasesGateway

internal data class RecordedBillingEvent(
    val name: String,
    val properties: Map<String, String> = emptyMap(),
)

internal class RecordingBillingAnalytics : AppAnalytics {
    val events = mutableListOf<RecordedBillingEvent>()

    override fun setDeviceId(id: String) {}
    override fun trackEvent(name: String, properties: Map<String, String>, userId: String?) {
        events.add(RecordedBillingEvent(name, properties))
    }

    override fun trackScreenView(screenName: String, tab: String?) {}
    override fun trackMatchClick(matchId: String, matchTitle: String, competitionName: String?) {}
    override fun trackVideoPlay(videoId: String, matchTitle: String, duration: Long?) {}
    override fun trackWatchOnYouTube(videoId: String, matchTitle: String?) {}
    override fun trackCompetitionFilter(competitionId: String, competitionName: String) {}
    override fun trackClubFavorite(clubId: String, clubName: String, action: String) {}
    override fun trackTabSwitch(tabName: String) {}
    override fun trackSessionStart(appVersion: String?) {}
    override fun trackDateFilter(date: String) {}
    override fun trackSignIn(userId: String?, email: String?) {}
    override fun trackSignOut(userId: String?) {}
    override fun trackPaywallView(source: String) =
        trackEvent("paywall_view", mapOf("source" to source))

    override fun trackPaywallOfferingsLoaded(packageCount: Int, productId: String, price: String) =
        trackEvent(
            "paywall_offerings_loaded",
            mapOf("package_count" to "$packageCount", "product_id" to productId, "price" to price),
        )

    override fun trackPaywallOfferingsFailed(errorCode: String, errorMessage: String) =
        trackEvent(
            "paywall_offerings_failed",
            mapOf("error_code" to errorCode, "error_message" to errorMessage),
        )

    override fun trackPurchaseAttempt(productId: String, price: String?, isSignedIn: Boolean) =
        trackEvent(
            "purchase_attempted",
            mapOf("product_id" to productId, "is_signed_in" to "$isSignedIn"),
        )

    override fun trackPurchaseSuccess(productId: String, isSignedIn: Boolean) =
        trackEvent(
            "purchase_completed",
            mapOf("product_id" to productId, "is_signed_in" to "$isSignedIn"),
        )

    override fun trackPurchaseCancelled(productId: String) =
        trackEvent("purchase_cancelled", mapOf("product_id" to productId))

    override fun trackPurchaseFailed(productId: String, errorCode: String, errorMessage: String) =
        trackEvent(
            "purchase_failed",
            mapOf("product_id" to productId, "error_code" to errorCode, "error_message" to errorMessage),
        )

    override fun trackRestoreAttempt() = trackEvent("restore_attempted")
    override fun trackRestoreResult(restored: Boolean, errorMessage: String?) =
        trackEvent("restore_result", mapOf("restored" to "$restored"))

    override fun trackClubFollow(clubName: String, followed: Boolean) {}
    override fun trackMatchView(matchId: String, home: String, away: String) {}
}

internal class FakePurchasesGateway(
    override var isConfigured: Boolean = true,
    override var currentAppUserId: String = "\$RCAnonymousID:test123",
    override var isAnonymous: Boolean = true,
    var activity: Activity? = null,
    var validPackageToken: Any = "remove_ads_lifetime",
    var initialCustomerError: BillingErrorInfo? = null,
    var offeringsError: BillingErrorInfo? = null,
    var purchaseError: Pair<BillingErrorInfo, Boolean>? = null,
    var restoreSnapshot: BillingCustomerSnapshot? = null,
    var restoreError: BillingErrorInfo? = null,
    var useRemoveAdsEntitlementOnSuccess: Boolean = true,
    var hasAnyActiveEntitlementOnSuccess: Boolean = true,
) : PurchasesGateway {

    private var listener: ((BillingCustomerSnapshot) -> Unit)? = null

    override fun currentActivity(): Activity? = activity

    override fun extractPackageInfo(packageToPurchase: Any): BillingPackageInfo? {
        if (packageToPurchase != validPackageToken) return null
        return BillingPackageInfo(
            rawPackage = packageToPurchase,
            productId = "remove_ads_lifetime",
            formattedPrice = "Rp 29.000",
        )
    }

    override fun setCustomerInfoListener(onUpdated: (BillingCustomerSnapshot) -> Unit) {
        listener = onUpdated
    }

    override fun getCustomerInfo(
        onSuccess: (BillingCustomerSnapshot) -> Unit,
        onError: (BillingErrorInfo) -> Unit,
    ) {
        val err = initialCustomerError
        if (err != null) onError(err) else onSuccess(currentSnapshot(false, false))
    }

    override fun getOfferings(
        onSuccess: (BillingOfferingSnapshot) -> Unit,
        onError: (BillingErrorInfo) -> Unit,
    ) {
        val err = offeringsError
        if (err != null) {
            onError(err)
        } else {
            onSuccess(
                BillingOfferingSnapshot(
                    rawOfferings = validPackageToken,
                    packageCount = 1,
                    primaryProductId = "remove_ads_lifetime",
                    primaryPrice = "Rp 29.000",
                ),
            )
        }
    }

    override fun purchase(
        activity: Activity,
        packageInfo: BillingPackageInfo,
        onCompleted: (BillingCustomerSnapshot) -> Unit,
        onError: (BillingErrorInfo, Boolean) -> Unit,
    ) {
        val err = purchaseError
        if (err != null) {
            onError(err.first, err.second)
            return
        }
        val snap = currentSnapshot(
            hasRemoveAds = useRemoveAdsEntitlementOnSuccess,
            hasAnyActive = hasAnyActiveEntitlementOnSuccess,
        )
        listener?.invoke(snap)
        onCompleted(snap)
    }

    override fun restorePurchases(
        onSuccess: (BillingCustomerSnapshot) -> Unit,
        onError: (BillingErrorInfo) -> Unit,
    ) {
        val err = restoreError
        if (err != null) {
            onError(err)
        } else {
            val snap = restoreSnapshot ?: currentSnapshot(true, true)
            onSuccess(snap)
        }
    }

    override fun syncPurchases(
        onSuccess: (BillingCustomerSnapshot) -> Unit,
        onError: (BillingErrorInfo) -> Unit,
    ) = onSuccess(currentSnapshot(true, true))

    override fun logIn(
        userId: String,
        onSuccess: (BillingCustomerSnapshot) -> Unit,
        onError: (BillingErrorInfo) -> Unit,
    ) {
        currentAppUserId = userId
        isAnonymous = false
        onSuccess(currentSnapshot(true, true))
    }

    override fun logOut(
        onSuccess: (BillingCustomerSnapshot) -> Unit,
        onError: (BillingErrorInfo) -> Unit,
    ) {
        currentAppUserId = "\$RCAnonymousID:reset"
        isAnonymous = true
        onSuccess(currentSnapshot(false, false))
    }

    private fun currentSnapshot(
        hasRemoveAds: Boolean,
        hasAnyActive: Boolean,
    ): BillingCustomerSnapshot = BillingCustomerSnapshot(
        appUserId = currentAppUserId,
        isAnonymous = isAnonymous,
        hasRemoveAdsEntitlement = hasRemoveAds,
        hasAnyActiveEntitlement = hasAnyActive,
    )
}
