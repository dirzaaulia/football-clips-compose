package com.dirzaaulia.footballclips.matrix

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.material3.Button
import androidx.compose.material3.Text
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertHeightIsAtLeast
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.StateRestorationTester
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.unit.dp
import com.dirzaaulia.footballclips.ui.adaptive.LocalWindowSizeProfile
import com.dirzaaulia.footballclips.ui.adaptive.WebNavigationRail
import com.dirzaaulia.footballclips.ui.adaptive.computeWindowSizeProfile
import com.dirzaaulia.footballclips.ui.components.common.FloatingPillNavigationBar
import com.dirzaaulia.footballclips.ui.home.HomeScreenShimmerLoading
import com.dirzaaulia.footballclips.ui.score.components.FixturesListSkeleton
import com.dirzaaulia.footballclips.ui.score.components.MatchCard
import com.dirzaaulia.footballclips.ui.score.components.StandingsTableSkeleton
import com.dirzaaulia.footballclips.ui.shorts.ShortsScreenShimmer
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class ResponsiveMatrixBehaviorTest {

    @get:Rule
    val composeRule = createComposeRule()

    @Test
    fun allTwelveCanonicalProfiles_matchGoogleAndroid17Breakpoints() {
        CanonicalWindowProfile.entries.forEach { entry ->
            val actual = computeWindowSizeProfile(entry.widthDp, entry.heightDp)
            assertEquals("widthClass mismatch for $entry", entry.expectedWidth, actual.widthClass)
            assertEquals("heightClass mismatch for $entry", entry.expectedHeight, actual.heightClass)
            assertEquals("navRail mismatch for $entry", entry.expectedNavRail, actual.shouldUseNavigationRail)
            assertEquals("sideSheet mismatch for $entry", entry.expectedSideSheet, actual.shouldUseSideSheet)
        }
    }

    @Test
    fun navigationSwitchesBetweenFloatingPillAndNavRailAcrossAll12Profiles() {
        var currentProfile by mutableStateOf(CanonicalWindowProfile.COMPACT_PHONE)
        composeRule.setContent {
            MatrixTestHost(profile = currentProfile) {
                val sizeProfile = LocalWindowSizeProfile.current
                Row(modifier = Modifier.fillMaxSize()) {
                    if (sizeProfile.shouldUseNavigationRail) {
                        Box(modifier = Modifier.testTag("nav_rail_host")) {
                            WebNavigationRail(currentDestination = null, onNavigate = {})
                        }
                    }
                    Box(modifier = Modifier.weight(1f)) {
                        if (!sizeProfile.shouldUseNavigationRail) {
                            Box(modifier = Modifier.testTag("floating_pill_host")) {
                                FloatingPillNavigationBar(currentDestination = null, onNavigate = {})
                            }
                        }
                    }
                }
            }
        }

        CanonicalWindowProfile.entries.forEach { profile ->
            currentProfile = profile
            composeRule.waitForIdle()
            if (profile.expectedNavRail) {
                composeRule.onNodeWithTag("nav_rail_host").assertExists()
                composeRule.onAllNodes(SemanticsMatcher.expectValue(SemanticsProperties.TestTag, "floating_pill_host")).assertCountEquals(0)
            } else {
                composeRule.onNodeWithTag("floating_pill_host").assertExists()
                composeRule.onAllNodes(SemanticsMatcher.expectValue(SemanticsProperties.TestTag, "nav_rail_host")).assertCountEquals(0)
            }
        }
    }

    @Test
    fun dynamicResizeAndProcessDeath_preserveSaveableState() {
        val restorationTester = StateRestorationTester(composeRule)
        var profile by mutableStateOf(CanonicalWindowProfile.COMPACT_PHONE)

        restorationTester.setContent {
            MatrixTestHost(profile = profile) {
                var selectedLeague by rememberSaveable { mutableStateOf("PL") }
                var spoilerFree by rememberSaveable { mutableStateOf(true) }
                Column {
                    Text(text = "League:$selectedLeague|Spoiler:$spoilerFree")
                    Button(onClick = { selectedLeague = "CL"; spoilerFree = false }) {
                        Text("ToggleState")
                    }
                }
            }
        }

        composeRule.onNodeWithText("ToggleState").assertHeightIsAtLeast(48.dp).performClick()
        composeRule.onNodeWithText("League:CL|Spoiler:false").assertIsDisplayed()

        listOf(
            CanonicalWindowProfile.UNFOLDED_FOLDABLE,
            CanonicalWindowProfile.TABLET_LANDSCAPE,
            CanonicalWindowProfile.LARGE_TABLET_LAPTOP,
            CanonicalWindowProfile.DESKTOP_EXTRA_LARGE,
        ).forEach { target ->
            profile = target
            composeRule.waitForIdle()
            composeRule.onNodeWithText("League:CL|Spoiler:false").assertIsDisplayed()
        }

        restorationTester.emulateSavedInstanceStateRestore()
        composeRule.onNodeWithText("League:CL|Spoiler:false").assertIsDisplayed()
    }

    @Test
    fun matchCardsAndSkeletons_enforceZeroEmojiAndZeroCircularSpinnerInvariants() {
        composeRule.setContent {
            MatrixTestHost(profile = CanonicalWindowProfile.COMPACT_PHONE) {
                Column(modifier = Modifier.fillMaxSize()) {
                    MatchCard(
                        match = UiTestFixtureFactory.sampleFinishedHighlightMatch(),
                        onWatchHighlightClick = {},
                    )
                    MatchCard(
                        match = UiTestFixtureFactory.sampleLiveMatch(),
                        onWatchHighlightClick = {},
                    )
                    Box(modifier = Modifier.height(180.dp)) {
                        HomeScreenShimmerLoading(isGrid = false, isLandscape = false)
                    }
                    Box(modifier = Modifier.height(140.dp)) {
                        StandingsTableSkeleton()
                    }
                    Box(modifier = Modifier.height(120.dp)) {
                        ShortsScreenShimmer()
                    }
                }
            }
        }

        composeRule.onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsProperties.ProgressBarRangeInfo)).assertCountEquals(0)
        listOf("\u26BD", "\uD83D\uDFE5", "\uD83D\uDFE8", "\uD83D\uDD04").forEach { emoji ->
            composeRule.onAllNodesWithText(emoji, substring = true).assertCountEquals(0)
        }
    }

    @Test
    fun fixturesListSkeleton_hasZeroCircularProgressIndicators() {
        composeRule.setContent {
            MatrixTestHost(profile = CanonicalWindowProfile.PHONE_LANDSCAPE) {
                FixturesListSkeleton()
            }
        }
        composeRule.onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsProperties.ProgressBarRangeInfo)).assertCountEquals(0)
    }
}
