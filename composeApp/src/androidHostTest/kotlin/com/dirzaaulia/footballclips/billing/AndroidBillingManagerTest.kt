package com.dirzaaulia.footballclips.billing

import android.app.Activity
import androidx.test.core.app.ApplicationProvider
import com.dirzaaulia.footballclips.data.billing.AndroidBillingManager
import com.dirzaaulia.footballclips.data.billing.BillingCustomerSnapshot
import com.dirzaaulia.footballclips.data.billing.BillingErrorInfo
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class AndroidBillingManagerTest {

    private fun createSut(gateway: FakePurchasesGateway): Pair<AndroidBillingManager, RecordingBillingAnalytics> {
        val analytics = RecordingBillingAnalytics()
        val mgr = AndroidBillingManager(
            context = ApplicationProvider.getApplicationContext(),
            analytics = analytics,
            gateway = gateway,
        )
        return mgr to analytics
    }

    @Test
    fun whenSdkNotConfigured_setsOfferingsErrorAndTracksNotConfigured() {
        val gateway = FakePurchasesGateway(isConfigured = false)
        val (mgr, analytics) = createSut(gateway)

        mgr.retryLoadOfferings()
        var completed = true
        mgr.purchasePackage("remove_ads_lifetime") { completed = it }

        assertFalse(completed)
        assertNotNull(mgr.offeringsError.value)
        assertEquals("paywall_offerings_failed", analytics.events.last().name)
        assertEquals("NOT_CONFIGURED", analytics.events.last().properties["error_code"])
    }

    @Test
    fun loadOfferingsSuccess_populatesOfferingsAndTracksFunnel() {
        val gateway = FakePurchasesGateway()
        val (mgr, analytics) = createSut(gateway)

        assertNull(mgr.offeringsError.value)
        assertEquals("remove_ads_lifetime", mgr.offerings.value)
        val loaded = analytics.events.single { it.name == "paywall_offerings_loaded" }
        assertEquals("1", loaded.properties["package_count"])
        assertEquals("Rp 29.000", loaded.properties["price"])
    }

    @Test
    fun loadOfferingsFailureAndRetryRecovery() = runBlocking {
        val gateway = FakePurchasesGateway(
            offeringsError = BillingErrorInfo("NETWORK_ERROR", "Play billing offline"),
        )
        val (mgr, analytics) = createSut(gateway)
        assertNull(mgr.offerings.value)
        assertEquals("Play billing offline", mgr.offeringsError.value)

        val errDeferred = async(start = CoroutineStart.UNDISPATCHED) {
            withTimeout(2_000) { mgr.errorEvent.first() }
        }
        mgr.retryLoadOfferings()
        assertTrue(errDeferred.await().contains("Play billing offline"))
        assertEquals("paywall_offerings_failed", analytics.events.last().name)

        gateway.offeringsError = null
        mgr.retryLoadOfferings()
        assertNotNull(mgr.offerings.value)
        assertNull(mgr.offeringsError.value)
        assertEquals("paywall_offerings_loaded", analytics.events.last().name)
    }

    @Test
    fun purchaseWithNullActivity_emitsErrorResetsLoadingAndCallsFalse() = runBlocking {
        val gateway = FakePurchasesGateway(activity = null)
        val (mgr, _) = createSut(gateway)

        val errDeferred = async(start = CoroutineStart.UNDISPATCHED) {
            withTimeout(2_000) { mgr.errorEvent.first() }
        }
        var completed = true
        mgr.purchasePackage("remove_ads_lifetime") { completed = it }

        assertFalse(completed)
        assertFalse(mgr.isLoading.value)
        assertTrue(errDeferred.await().contains("App window not ready"))
    }

    @Test
    fun purchaseWithInvalidPackage_emitsErrorAndCallsFalse() = runBlocking {
        val activity = Robolectric.buildActivity(Activity::class.java).create().get()
        val gateway = FakePurchasesGateway(activity = activity)
        val (mgr, _) = createSut(gateway)

        val errDeferred = async(start = CoroutineStart.UNDISPATCHED) {
            withTimeout(2_000) { mgr.errorEvent.first() }
        }
        var completed = true
        mgr.purchasePackage("unexpected_token") { completed = it }

        assertFalse(completed)
        assertTrue(errDeferred.await().contains("Invalid purchase package"))
    }

    @Test
    fun purchaseSuccessAnonymous_unlocksPremiumViaRemoveAdsEntitlement() = runBlocking {
        val activity = Robolectric.buildActivity(Activity::class.java).create().get()
        val gateway = FakePurchasesGateway(activity = activity, isAnonymous = true)
        val (mgr, analytics) = createSut(gateway)

        val msgDeferred = async(start = CoroutineStart.UNDISPATCHED) {
            withTimeout(2_000) { mgr.messageEvent.first() }
        }
        var completed = false
        mgr.purchasePackage("remove_ads_lifetime") { completed = it }

        assertTrue(completed)
        assertTrue(mgr.isPremium.value)
        assertFalse(mgr.isLoading.value)
        assertTrue(msgDeferred.await().contains("Purchase completed successfully"))
        val names = analytics.events.map { it.name }
        assertTrue(names.contains("purchase_attempted"))
        assertTrue(names.contains("purchase_completed"))
    }

    @Test
    fun purchaseSuccessFallbackActiveEntitlement_unlocksPremium() {
        val activity = Robolectric.buildActivity(Activity::class.java).create().get()
        val gateway = FakePurchasesGateway(
            activity = activity,
            useRemoveAdsEntitlementOnSuccess = false,
        )
        val (mgr, _) = createSut(gateway)

        var completed = false
        mgr.purchasePackage("remove_ads_lifetime") { completed = it }

        assertTrue(completed)
        assertTrue(mgr.isPremium.value)
    }

    @Test
    fun purchaseUserCancelled_tracksCancelledWithoutErrorEvent() = runBlocking {
        val activity = Robolectric.buildActivity(Activity::class.java).create().get()
        val gateway = FakePurchasesGateway(
            activity = activity,
            purchaseError = BillingErrorInfo("PURCHASE_CANCELLED_ERROR", "Cancelled") to true,
        )
        val (mgr, analytics) = createSut(gateway)

        val msgDeferred = async(start = CoroutineStart.UNDISPATCHED) {
            withTimeout(2_000) { mgr.messageEvent.first() }
        }
        var completed = true
        mgr.purchasePackage("remove_ads_lifetime") { completed = it }

        assertFalse(completed)
        assertFalse(mgr.isPremium.value)
        assertFalse(mgr.isLoading.value)
        assertEquals("purchase_cancelled", analytics.events.last().name)
        assertEquals("Purchase was cancelled.", msgDeferred.await())
    }

    @Test
    fun purchaseDeclinedOrPending_tracksFailedWithErrorCodeAndEmitsError() = runBlocking {
        val activity = Robolectric.buildActivity(Activity::class.java).create().get()
        val gateway = FakePurchasesGateway(
            activity = activity,
            purchaseError = BillingErrorInfo("PAYMENT_PENDING_ERROR", "Card declined") to false,
        )
        val (mgr, analytics) = createSut(gateway)

        val errDeferred = async(start = CoroutineStart.UNDISPATCHED) {
            withTimeout(2_000) { mgr.errorEvent.first() }
        }
        var completed = true
        mgr.purchasePackage("remove_ads_lifetime") { completed = it }

        assertFalse(completed)
        assertFalse(mgr.isPremium.value)
        assertFalse(mgr.isLoading.value)
        val failed = analytics.events.last()
        assertEquals("purchase_failed", failed.name)
        assertEquals("PAYMENT_PENDING_ERROR", failed.properties["error_code"])
        assertTrue(errDeferred.await().contains("Card declined"))
    }

    @Test
    fun restoreFoundEmptyAndError_andIdentifyLogOut() = runBlocking {
        val gateway = FakePurchasesGateway(
            restoreSnapshot = BillingCustomerSnapshot("rc_1", isAnonymous = true, hasRemoveAdsEntitlement = true, hasAnyActiveEntitlement = true),
        )
        val (mgr, analytics) = createSut(gateway)

        var restored = false
        mgr.restorePurchases { restored = it }
        assertTrue(restored)
        assertTrue(mgr.isPremium.value)
        assertEquals("restore_result", analytics.events.last().name)
        assertEquals("true", analytics.events.last().properties["restored"])

        mgr.identify("supabase_uid_1")
        assertFalse(mgr.customerInfo.value?.isAnonymous ?: true)

        mgr.logOut()
        assertFalse(mgr.isPremium.value)
        assertTrue(mgr.customerInfo.value?.isAnonymous ?: false)

        gateway.restoreError = BillingErrorInfo("STORE_PROBLEM_ERROR", "Store unavailable")
        val errDeferred = async(start = CoroutineStart.UNDISPATCHED) {
            withTimeout(2_000) { mgr.errorEvent.first() }
        }
        mgr.restorePurchases { restored = it }
        assertFalse(restored)
        assertTrue(errDeferred.await().contains("Restore failed"))
    }
}
