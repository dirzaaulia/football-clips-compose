package com.dirzaaulia.footballclips.screenshots

import com.dirzaaulia.footballclips.data.model.HighlightUiItem
import com.dirzaaulia.footballclips.matrix.CanonicalWindowProfile
import com.dirzaaulia.footballclips.matrix.UiTestFixtureFactory
import com.dirzaaulia.footballclips.ui.components.common.MyClubsSheetContent
import com.dirzaaulia.footballclips.ui.components.filter.CompetitionSheetContent
import com.dirzaaulia.footballclips.ui.components.paywall.PaywallSheetContent
import com.dirzaaulia.footballclips.ui.components.paywall.PaywallState
import com.dirzaaulia.footballclips.ui.components.player.ReportHighlightFormContent
import com.dirzaaulia.footballclips.ui.components.player.VideoMetadata
import androidx.compose.ui.test.junit4.createComposeRule
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = SCREENSHOT_QUALIFIERS)
class SheetsMatrixScreenshotTest {

    @get:Rule
    val composeRule = createComposeRule()

    private val sheetMatrix = listOf(
        "CompactPhone_360x800" to (CanonicalWindowProfile.COMPACT_PHONE to 1.0f),
        "UnfoldedFoldable_717x841" to (CanonicalWindowProfile.UNFOLDED_FOLDABLE to 1.0f),
        "LargeTablet_1280x800" to (CanonicalWindowProfile.LARGE_TABLET_LAPTOP to 1.0f),
        "CompactPhone_FontScale200" to (CanonicalWindowProfile.COMPACT_PHONE to 2.0f),
    )

    @Test
    fun paywallSheet_allBillingStatesAndMatrix() {
        val offering = UiTestFixtureFactory.sampleOfferingDisplayInfo()
        val inactiveInfo = UiTestFixtureFactory.sampleCustomerInfo(isActive = false)
        val activeInfo = UiTestFixtureFactory.sampleCustomerInfo(isActive = true)
        val cases = buildList {
            sheetMatrix.forEach { (label, pair) ->
                val (profile, scale) = pair
                add(MatrixSnapshotCase("sheet_paywall_ready_$label", profile, scale) {
                    PaywallSheetContent(
                        isSideSheet = profile.expectedSideSheet,
                        isWasm = false,
                        paywallState = PaywallState.NON_PREMIUM,
                        displayInfo = offering,
                        profile = null,
                        customerInfo = inactiveInfo,
                        isLoading = false,
                        onSignInClick = {},
                        onPurchaseClick = {},
                        onSignOutClick = {},
                        onDismiss = {},
                    )
                })
            }
            add(MatrixSnapshotCase("sheet_paywall_error_compact", CanonicalWindowProfile.COMPACT_PHONE) {
                PaywallSheetContent(
                    isSideSheet = false,
                    isWasm = false,
                    paywallState = PaywallState.NON_PREMIUM,
                    displayInfo = null,
                    offeringsError = "Google Play unavailable",
                    profile = null,
                    customerInfo = inactiveInfo,
                    isLoading = false,
                    onSignInClick = {},
                    onPurchaseClick = {},
                    onSignOutClick = {},
                    onDismiss = {},
                )
            })
            add(MatrixSnapshotCase("sheet_paywall_pro_active_compact", CanonicalWindowProfile.COMPACT_PHONE) {
                PaywallSheetContent(
                    isSideSheet = false,
                    isWasm = false,
                    paywallState = PaywallState.PREMIUM_ACTIVE,
                    displayInfo = offering,
                    profile = UiTestFixtureFactory.sampleProfile(),
                    customerInfo = activeInfo,
                    isLoading = false,
                    onSignInClick = {},
                    onPurchaseClick = {},
                    onSignOutClick = {},
                    onDismiss = {},
                )
            })
            add(MatrixSnapshotCase("sheet_paywall_verifying_compact", CanonicalWindowProfile.COMPACT_PHONE) {
                PaywallSheetContent(
                    isSideSheet = false,
                    isWasm = false,
                    paywallState = PaywallState.VERIFYING,
                    displayInfo = null,
                    profile = null,
                    customerInfo = null,
                    isLoading = true,
                    onSignInClick = {},
                    onPurchaseClick = {},
                    onSignOutClick = {},
                    onDismiss = {},
                )
            })
        }
        captureMatrixSeries(composeRule, cases)
    }

    @Test
    fun operationalSheetsAndMatchCentreMetadata_acrossMatrix() {
        val match = UiTestFixtureFactory.sampleFinishedHighlightMatch()
        val clubs = UiTestFixtureFactory.sampleClubs()
        val comps = UiTestFixtureFactory.sampleCompetitions()
        val cases = buildList {
            sheetMatrix.forEach { (label, pair) ->
                val (profile, scale) = pair
                add(MatrixSnapshotCase("sheet_report_highlight_$label", profile, scale) {
                    ReportHighlightFormContent(
                        match = match,
                        videoId = match.highlightVideoId.orEmpty(),
                        selectedReason = "wrong_match",
                        note = "Highlights show wrong derby",
                        isSubmitting = false,
                        errorMsg = null,
                        onReasonSelected = {},
                        onNoteChanged = {},
                        onSubmit = {},
                    )
                })
                add(MatrixSnapshotCase("sheet_my_clubs_$label", profile, scale) {
                    MyClubsSheetContent(
                        selectedClubIds = setOf("club_359"),
                        onToggleClub = {},
                        onDismissRequest = {},
                        clubs = clubs,
                        competitions = comps,
                        isSideSheet = profile.expectedSideSheet,
                        isPremium = false,
                    )
                })
                add(MatrixSnapshotCase("sheet_competitions_$label", profile, scale) {
                    CompetitionSheetContent(
                        leagues = comps,
                        selectedLeagueId = 39,
                        selectedCompetitionId = "PL",
                        showAll = true,
                        onLeagueSelected = { _, _ -> },
                        onClose = {},
                    )
                })
                add(MatrixSnapshotCase("match_centre_metadata_$label", profile, scale) {
                    VideoMetadata(
                        item = HighlightUiItem.OracleMatch(match),
                        isMerchandiseEnabled = false,
                        hasVideo = true,
                        onReportClick = {},
                    )
                })
            }
        }
        captureMatrixSeries(composeRule, cases)
    }
}
