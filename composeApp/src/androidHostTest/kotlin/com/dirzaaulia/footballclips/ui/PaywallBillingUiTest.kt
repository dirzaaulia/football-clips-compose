package com.dirzaaulia.footballclips.ui

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import com.dirzaaulia.footballclips.matrix.CanonicalWindowProfile
import com.dirzaaulia.footballclips.matrix.MatrixTestHost
import com.dirzaaulia.footballclips.matrix.UiTestFixtureFactory
import com.dirzaaulia.footballclips.ui.components.paywall.OfferingDisplayInfo
import com.dirzaaulia.footballclips.ui.components.paywall.OfferingPackageOption
import com.dirzaaulia.footballclips.ui.components.paywall.PaywallBottomSheet
import com.dirzaaulia.footballclips.ui.components.paywall.PaywallSheetContent
import com.dirzaaulia.footballclips.ui.components.paywall.PaywallState
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35])
class PaywallBillingUiTest {

    @get:Rule
    val composeRule = createComposeRule()

    @Test
    fun directAnonymousPurchase_clicksUpgradeAndTransitionsToProActive() {
        var purchasedPkg: Any? = null
        composeRule.setContent {
            var isPremium by remember { mutableStateOf(false) }
            var info by remember { mutableStateOf(UiTestFixtureFactory.sampleCustomerInfo(isActive = false)) }
            MatrixTestHost(profile = CanonicalWindowProfile.COMPACT_PHONE) {
                PaywallBottomSheet(
                    isPremium = isPremium,
                    profile = null,
                    customerInfo = info,
                    offerings = UiTestFixtureFactory.sampleOfferingDisplayInfo(),
                    onSignInClick = {},
                    onPurchaseClick = { pkg ->
                        purchasedPkg = pkg
                        isPremium = true
                        info = UiTestFixtureFactory.sampleCustomerInfo(isActive = true)
                    },
                    onSignOutClick = {},
                    onDismiss = {},
                )
            }
        }

        composeRule.onNodeWithText("Optional Device Sync").performScrollTo().assertIsDisplayed()
        composeRule.onNodeWithText("Upgrade for Rp 29.000").performScrollTo().assertIsEnabled().performClick()
        assertEquals("remove_ads_lifetime", purchasedPkg)
        composeRule.waitForIdle()
        composeRule.onNodeWithText("Premium Active").performScrollTo().assertIsDisplayed()
        composeRule.onNodeWithText("Active / Lifetime").performScrollTo().assertIsDisplayed()
    }

    @Test
    fun offeringsFailure_showsErrorAndInvokesRetryCallback() {
        var retried = false
        composeRule.setContent {
            MatrixTestHost(profile = CanonicalWindowProfile.COMPACT_PHONE) {
                PaywallSheetContent(
                    isSideSheet = false,
                    isWasm = false,
                    paywallState = PaywallState.NON_PREMIUM,
                    displayInfo = null,
                    offeringsError = "Play Store timeout",
                    profile = null,
                    customerInfo = UiTestFixtureFactory.sampleCustomerInfo(isActive = false),
                    isLoading = false,
                    onSignInClick = {},
                    onPurchaseClick = {},
                    onRetryOfferings = { retried = true },
                    onSignOutClick = {},
                    onDismiss = {},
                )
            }
        }

        composeRule.onNodeWithText("Unable to load Play Store packages: Play Store timeout")
            .performScrollTo()
            .assertIsDisplayed()
        composeRule.onNodeWithText("Retry Loading Packages").performScrollTo().performClick()
        assertTrue(retried)
    }

    @Test
    fun restorePurchases_clicksRestoreButtonAndTriggersCallback() {
        var restoredClicked = false
        composeRule.setContent {
            MatrixTestHost(profile = CanonicalWindowProfile.UNFOLDED_FOLDABLE) {
                PaywallBottomSheet(
                    isPremium = false,
                    profile = null,
                    customerInfo = null,
                    offerings = UiTestFixtureFactory.sampleOfferingDisplayInfo(),
                    onSignInClick = {},
                    onPurchaseClick = {},
                    onRestoreClick = { restoredClicked = true },
                    onSignOutClick = {},
                    onDismiss = {},
                )
            }
        }

        composeRule.onNodeWithContentDescription("Close").assertIsDisplayed()
        composeRule.onNodeWithText("Restore Purchases").performScrollTo().performClick()
        assertTrue(restoredClicked)
    }

    @Test
    fun paywallCtasRemainReachableAcrossCriticalResponsiveAndFontScaleProfiles() {
        val profiles = listOf(
            CanonicalWindowProfile.COMPACT_PHONE to 1.0f,
            CanonicalWindowProfile.FLIP_OUTER_COVER to 1.0f,
            CanonicalWindowProfile.SPLIT_SCREEN_NARROW to 1.0f,
            CanonicalWindowProfile.PHONE_LANDSCAPE to 1.0f,
            CanonicalWindowProfile.DESKTOP_EXTRA_LARGE to 1.0f,
            CanonicalWindowProfile.COMPACT_PHONE to 2.0f,
        )

        var currentIndex by mutableStateOf(0)
        composeRule.setContent {
            val (profile, scale) = profiles[currentIndex]
            MatrixTestHost(profile = profile, fontScale = scale) {
                PaywallSheetContent(
                    isSideSheet = profile.expectedSideSheet,
                    isWasm = false,
                    paywallState = PaywallState.NON_PREMIUM,
                    displayInfo = UiTestFixtureFactory.sampleOfferingDisplayInfo(),
                    profile = null,
                    customerInfo = null,
                    isLoading = false,
                    onSignInClick = {},
                    onPurchaseClick = {},
                    onRestoreClick = {},
                    onSignOutClick = {},
                    onDismiss = {},
                )
            }
        }

        profiles.indices.forEach { idx ->
            currentIndex = idx
            composeRule.waitForIdle()
            composeRule.onNodeWithText("Upgrade for Rp 29.000").performScrollTo().assertIsDisplayed()
            composeRule.onNodeWithText("Restore Purchases").performScrollTo().assertIsDisplayed()
        }
    }

    @Test
    fun recurringTierSelection_displaysRenewalDisclosureLegalLinksAndInlineStatus() {
        val packages = listOf(
            OfferingPackageOption(
                id = "monthly_pro",
                label = "Monthly",
                price = "$1.99",
                rcPackage = "pkg_monthly",
                isRecurring = true,
                billingDisclosure = "Renews monthly on Google Play until cancelled. Cancel anytime in Play Store.",
            ),
            OfferingPackageOption(
                id = "lifetime_pro",
                label = "Lifetime",
                price = "$9.99",
                badge = "One-Time",
                rcPackage = "pkg_lifetime",
                isRecurring = false,
                billingDisclosure = "One-time lifetime unlock on Google Play. No recurring charge.",
            ),
        )
        composeRule.setContent {
            MatrixTestHost(profile = CanonicalWindowProfile.COMPACT_PHONE) {
                PaywallSheetContent(
                    isSideSheet = false,
                    isWasm = false,
                    paywallState = PaywallState.NON_PREMIUM,
                    displayInfo = OfferingDisplayInfo(price = "$1.99", rcPackage = "pkg_monthly", packages = packages),
                    billingStatusMessage = "Purchase failed: Payment declined",
                    profile = null,
                    customerInfo = null,
                    isLoading = false,
                    onSignInClick = {},
                    onPurchaseClick = {},
                    onRestoreClick = {},
                    onSignOutClick = {},
                    onDismiss = {},
                )
            }
        }

        composeRule.onNodeWithText("Renews monthly on Google Play", substring = true).performScrollTo().assertIsDisplayed()
        composeRule.onNodeWithText("Terms").performScrollTo().assertIsDisplayed()
        composeRule.onNodeWithText("Privacy Policy").performScrollTo().assertIsDisplayed()
        composeRule.onNodeWithText("Purchase failed: Payment declined").performScrollTo().assertIsDisplayed()
        composeRule.onNodeWithText("Lifetime").performScrollTo().performClick()
        composeRule.onNodeWithText("One-time lifetime unlock on Google Play", substring = true).performScrollTo().assertIsDisplayed()
    }
}
