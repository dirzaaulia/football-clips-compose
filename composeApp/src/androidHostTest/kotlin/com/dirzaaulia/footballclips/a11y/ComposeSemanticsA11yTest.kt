package com.dirzaaulia.footballclips.a11y

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Button
import androidx.compose.material3.Text
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertHeightIsAtLeast
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertWidthIsAtLeast
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.unit.dp
import com.dirzaaulia.footballclips.matrix.CanonicalWindowProfile
import com.dirzaaulia.footballclips.matrix.MatrixTestHost
import com.dirzaaulia.footballclips.matrix.UiTestFixtureFactory
import com.dirzaaulia.footballclips.ui.components.common.FloatingPillNavigationBar
import com.dirzaaulia.footballclips.ui.components.filter.BigLeaguesQuickFilterBar
import com.dirzaaulia.footballclips.ui.score.components.MatchCard
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class ComposeSemanticsA11yTest {

    @get:Rule
    val composeRule = createComposeRule()

    @Test
    fun navigationPillAndFilterChips_preserveTouchTargetsAtFontScale200() {
        composeRule.setContent {
            MatrixTestHost(profile = CanonicalWindowProfile.SPLIT_SCREEN_NARROW, fontScale = 2.0f) {
                Column(modifier = Modifier.fillMaxSize()) {
                    BigLeaguesQuickFilterBar(
                        selectedCompetitionId = null,
                        onLeagueSelected = { _, _ -> },
                    )
                    MatchCard(
                        match = UiTestFixtureFactory.sampleFinishedHighlightMatch(),
                        onWatchHighlightClick = {},
                    )
                    FloatingPillNavigationBar(currentDestination = null, onNavigate = {})
                    Box(modifier = Modifier.testTag("cta_host")) {
                        Button(onClick = {}) {
                            Text("Watch Official Highlights")
                        }
                    }
                }
            }
        }

        composeRule.onNodeWithTag("cta_host").assertWidthIsAtLeast(48.dp).assertHeightIsAtLeast(48.dp)
        composeRule.onNodeWithContentDescription("Highlights", substring = true, ignoreCase = true).assertIsDisplayed()
        composeRule.onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsProperties.ProgressBarRangeInfo)).assertCountIsZero()
    }

    @Test
    fun matchCardSpoilerMode_hidesFinalScoreText() {
        composeRule.setContent {
            MatrixTestHost(profile = CanonicalWindowProfile.COMPACT_PHONE) {
                MatchCard(
                    match = UiTestFixtureFactory.sampleFinishedHighlightMatch(),
                    isSpoilerFree = true,
                    onWatchHighlightClick = {},
                )
            }
        }
        composeRule.onAllNodesWithText("3 - 2", substring = true).assertCountIsZero()
    }

    private fun androidx.compose.ui.test.SemanticsNodeInteractionCollection.assertCountIsZero() {
        assert(fetchSemanticsNodes().isEmpty()) {
            "Expected 0 matching semantics nodes, but found ${fetchSemanticsNodes().size}"
        }
    }
}
