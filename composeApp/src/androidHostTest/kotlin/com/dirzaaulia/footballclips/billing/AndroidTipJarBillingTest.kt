package com.dirzaaulia.footballclips.billing

import android.app.Activity
import androidx.test.core.app.ApplicationProvider
import com.dirzaaulia.footballclips.data.billing.AndroidBillingManager
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class AndroidTipJarBillingTest {

    @Test
    fun purchaseTipPackage_emitsThankYouWithoutUnlockingPremium() = runBlocking {
        val activity = Robolectric.buildActivity(Activity::class.java).create().get()
        val gateway = FakePurchasesGateway(
            activity = activity,
            validPackageToken = "tip_coffee",
            useRemoveAdsEntitlementOnSuccess = false,
            hasAnyActiveEntitlementOnSuccess = false,
        )
        val analytics = RecordingBillingAnalytics()
        val mgr = AndroidBillingManager(
            context = ApplicationProvider.getApplicationContext(),
            analytics = analytics,
            gateway = gateway,
        )

        val msgDeferred = async(start = CoroutineStart.UNDISPATCHED) {
            withTimeout(2_000) { mgr.messageEvent.first() }
        }
        var ok = false
        mgr.purchaseTipPackage("tip_coffee") { ok = it }

        assertTrue(ok)
        assertFalse(mgr.isPremium.value)
        assertEquals("Thank you for supporting independent Football Highlights & Clips development!", msgDeferred.await())
        assertEquals("purchase_completed", analytics.events.last().name)
    }
}
