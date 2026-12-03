package com.dirzaaulia.footballclips.journeys

import com.dirzaaulia.footballclips.data.analytics.AppAnalytics
import com.dirzaaulia.footballclips.data.billing.BillingManager
import com.dirzaaulia.footballclips.data.billing.CustomerInfoModel
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

private enum class FakePurchaseOutcome { SUCCESS, FAILURE, CANCELLED }

private data class RecordedEvent(
    val name: String,
    val properties: Map<String, String> = emptyMap(),
)

private class RecordingAnalytics : AppAnalytics {
    val events = mutableListOf<RecordedEvent>()

    override fun setDeviceId(id: String) {}
    override fun trackEvent(name: String, properties: Map<String, String>, userId: String?) {
        events.add(RecordedEvent(name, properties))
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
    override fun trackPaywallView(source: String) = trackEvent("paywall_view", mapOf("source" to source))
    override fun trackPaywallOfferingsLoaded(packageCount: Int, productId: String, price: String) =
        trackEvent("paywall_offerings_loaded", mapOf("package_count" to "$packageCount", "product_id" to productId, "price" to price))
    override fun trackPaywallOfferingsFailed(errorCode: String, errorMessage: String) =
        trackEvent("paywall_offerings_failed", mapOf("error_code" to errorCode, "error_message" to errorMessage))
    override fun trackPurchaseAttempt(productId: String, price: String?, isSignedIn: Boolean) =
        trackEvent("purchase_attempted", mapOf("product_id" to productId, "is_signed_in" to "$isSignedIn"))
    override fun trackPurchaseSuccess(productId: String, isSignedIn: Boolean) =
        trackEvent("purchase_completed", mapOf("product_id" to productId, "is_signed_in" to "$isSignedIn"))
    override fun trackPurchaseCancelled(productId: String) =
        trackEvent("purchase_cancelled", mapOf("product_id" to productId))
    override fun trackPurchaseFailed(productId: String, errorCode: String, errorMessage: String) =
        trackEvent("purchase_failed", mapOf("product_id" to productId, "error_code" to errorCode, "error_message" to errorMessage))
    override fun trackRestoreAttempt() = trackEvent("restore_attempted")
    override fun trackRestoreResult(restored: Boolean, errorMessage: String?) =
        trackEvent("restore_result", mapOf("restored" to "$restored"))
    override fun trackClubFollow(clubName: String, followed: Boolean) {}
    override fun trackMatchView(matchId: String, home: String, away: String) {}
}

private class FakeBillingManager(
    private val analytics: RecordingAnalytics,
    var outcome: FakePurchaseOutcome = FakePurchaseOutcome.SUCCESS,
    var restoreFindsEntitlement: Boolean = true,
    var offeringsShouldFail: Boolean = false,
) : BillingManager {
    private val _isPremium = MutableStateFlow(false)
    override val isPremium: StateFlow<Boolean> = _isPremium.asStateFlow()

    private val _offerings = MutableStateFlow<Any?>(null)
    override val offerings: StateFlow<Any?> = _offerings.asStateFlow()

    private val _offeringsError = MutableStateFlow<String?>(null)
    override val offeringsError: StateFlow<String?> = _offeringsError.asStateFlow()

    private val _customerInfo = MutableStateFlow<CustomerInfoModel?>(
        CustomerInfoModel("Google Play Store", "\$RCAnonymousID:abc", false, isAnonymous = true),
    )
    override val customerInfo: StateFlow<CustomerInfoModel?> = _customerInfo.asStateFlow()

    private val _isLoading = MutableStateFlow(false)
    override val isLoading: StateFlow<Boolean> = _isLoading.asStateFlow()

    private val _errorEvent = MutableSharedFlow<String>(replay = 1)
    override val errorEvent: SharedFlow<String> = _errorEvent.asSharedFlow()

    private val _messageEvent = MutableSharedFlow<String>(replay = 1)
    override val messageEvent: SharedFlow<String> = _messageEvent.asSharedFlow()

    override fun retryLoadOfferings() {
        if (offeringsShouldFail) {
            _offerings.value = null
            _offeringsError.value = "Network timeout"
            analytics.trackPaywallOfferingsFailed("NETWORK_ERROR", "Network timeout")
        } else {
            _offeringsError.value = null
            _offerings.value = "remove_ads_lifetime"
            analytics.trackPaywallOfferingsLoaded(1, "remove_ads_lifetime", "Rp 29.000")
        }
    }

    override fun purchasePackage(packageToPurchase: Any, onComplete: ((Boolean) -> Unit)?) {
        val productId = packageToPurchase.toString()
        val isSignedIn = _customerInfo.value?.isAnonymous == false
        analytics.trackPurchaseAttempt(productId, "Rp 29.000", isSignedIn)
        when (outcome) {
            FakePurchaseOutcome.SUCCESS -> {
                _isPremium.value = true
                _customerInfo.value = _customerInfo.value?.copy(isActive = true)
                analytics.trackPurchaseSuccess(productId, isSignedIn)
                _messageEvent.tryEmit("Purchase completed successfully!")
                onComplete?.invoke(true)
            }
            FakePurchaseOutcome.FAILURE -> {
                analytics.trackPurchaseFailed(productId, "PAYMENT_PENDING_OR_DECLINED", "Card declined")
                _errorEvent.tryEmit("Purchase failed: Card declined")
                onComplete?.invoke(false)
            }
            FakePurchaseOutcome.CANCELLED -> {
                analytics.trackPurchaseCancelled(productId)
                _messageEvent.tryEmit("Purchase was cancelled.")
                onComplete?.invoke(false)
            }
        }
    }

    override fun purchaseTipPackage(packageToPurchase: Any, onComplete: ((Boolean) -> Unit)?) {
        onComplete?.invoke(outcome == FakePurchaseOutcome.SUCCESS)
    }

    override fun restorePurchases(onComplete: ((Boolean) -> Unit)?) {
        analytics.trackRestoreAttempt()
        if (restoreFindsEntitlement) {
            _isPremium.value = true
            _customerInfo.value = _customerInfo.value?.copy(isActive = true)
        }
        analytics.trackRestoreResult(restoreFindsEntitlement)
        onComplete?.invoke(restoreFindsEntitlement)
    }

    override fun identify(userId: String) {
        _customerInfo.value = _customerInfo.value?.copy(userId = userId, isAnonymous = false)
    }

    override fun syncPurchases(onComplete: ((Boolean) -> Unit)?) {
        onComplete?.invoke(_isPremium.value)
    }

    override fun logOut() {
        _isPremium.value = false
        _customerInfo.value = CustomerInfoModel("Google Play Store", "\$RCAnonymousID:abc", false, isAnonymous = true)
    }
}

class PremiumBillingJourneyTest {

    @Test
    fun testAnonymousDirectPurchaseSuccessTracksFunnelAndUnlocksPremium() = runBlocking {
        val analytics = RecordingAnalytics()
        val billing = FakeBillingManager(analytics, outcome = FakePurchaseOutcome.SUCCESS)

        analytics.trackPaywallView("home_topbar")
        billing.retryLoadOfferings()
        var completed = false
        billing.purchasePackage("remove_ads_lifetime") { completed = it }

        assertTrue(completed)
        assertTrue(billing.isPremium.value)
        assertEquals(
            listOf("paywall_view", "paywall_offerings_loaded", "purchase_attempted", "purchase_completed"),
            analytics.events.map { it.name },
        )
        assertEquals("false", analytics.events.last().properties["is_signed_in"])
    }

    @Test
    fun testPurchaseFailureEmitsErrorAndTracksReason() = runBlocking {
        val analytics = RecordingAnalytics()
        val billing = FakeBillingManager(analytics, outcome = FakePurchaseOutcome.FAILURE)

        var completed = true
        billing.purchasePackage("remove_ads_lifetime") { completed = it }

        assertFalse(completed)
        assertFalse(billing.isPremium.value)
        assertTrue(billing.errorEvent.first().contains("Card declined"))
        val failed = analytics.events.last()
        assertEquals("purchase_failed", failed.name)
        assertEquals("PAYMENT_PENDING_OR_DECLINED", failed.properties["error_code"])
    }

    @Test
    fun testPurchaseCancelledTracksCancelWithoutError() = runBlocking {
        val analytics = RecordingAnalytics()
        val billing = FakeBillingManager(analytics, outcome = FakePurchaseOutcome.CANCELLED)

        var completed = true
        billing.purchasePackage("remove_ads_lifetime") { completed = it }

        assertFalse(completed)
        assertFalse(billing.isPremium.value)
        assertEquals("purchase_cancelled", analytics.events.last().name)
        assertEquals("Purchase was cancelled.", billing.messageEvent.first())
    }

    @Test
    fun testOfferingsFailureRecoversOnRetry() {
        val analytics = RecordingAnalytics()
        val billing = FakeBillingManager(analytics, offeringsShouldFail = true)

        billing.retryLoadOfferings()
        assertNull(billing.offerings.value)
        assertNotNull(billing.offeringsError.value)
        assertEquals("paywall_offerings_failed", analytics.events.last().name)

        billing.offeringsShouldFail = false
        billing.retryLoadOfferings()
        assertNotNull(billing.offerings.value)
        assertNull(billing.offeringsError.value)
        assertEquals("paywall_offerings_loaded", analytics.events.last().name)
    }

    @Test
    fun testRestoreAndPostPurchaseIdentifyPreservesEntitlement() {
        val analytics = RecordingAnalytics()
        val billing = FakeBillingManager(analytics, restoreFindsEntitlement = true)

        var restored = false
        billing.restorePurchases { restored = it }

        assertTrue(restored)
        assertTrue(billing.isPremium.value)
        assertEquals(listOf("restore_attempted", "restore_result"), analytics.events.map { it.name })

        billing.identify("user_uuid_123")
        assertTrue(billing.isPremium.value)
        assertFalse(billing.customerInfo.value?.isAnonymous ?: true)
    }
}
