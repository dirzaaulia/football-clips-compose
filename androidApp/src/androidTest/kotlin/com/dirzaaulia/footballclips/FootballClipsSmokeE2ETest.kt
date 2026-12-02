package com.dirzaaulia.footballclips

import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.UiDevice
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class FootballClipsSmokeE2ETest {

    @get:Rule
    val composeRule = createAndroidComposeRule<MainActivity>()

    @Test
    fun appBootsNavigatesTabsAndSurvivesOrientationAndRecreation() {
        val device = UiDevice.getInstance(InstrumentationRegistry.getInstrumentation())
        composeRule.waitForIdle()
        dismissOnboardingIfPresent()
        navigatePrimaryTabs()
        assertUiHygieneInvariants()
        openSettingsIfPresent()
        verifyOrientationAndRecreation(device)
    }

    private fun dismissOnboardingIfPresent() {
        if (composeRule.onAllNodesWithText("Skip").fetchSemanticsNodes().isNotEmpty()) {
            composeRule.onNodeWithText("Skip").performClick()
            composeRule.waitForIdle()
        }
    }

    private fun navigatePrimaryTabs() {
        composeRule.onNodeWithText("Highlights").assertIsDisplayed()
        listOf("Fixtures", "Standings", "Shorts").forEach { tab ->
            if (composeRule.onAllNodesWithText(tab).fetchSemanticsNodes().isNotEmpty()) {
                composeRule.onNodeWithText(tab).performClick()
                composeRule.waitForIdle()
            }
        }
    }

    private fun assertUiHygieneInvariants() {
        composeRule.onAllNodes(
            SemanticsMatcher.keyIsDefined(SemanticsProperties.ProgressBarRangeInfo),
        ).assertCountEquals(0)
        listOf("\u26BD", "\uD83D\uDFE5", "\uD83D\uDFE8", "\uD83D\uDD04").forEach { emoji ->
            composeRule.onAllNodesWithText(emoji, substring = true).assertCountEquals(0)
        }
    }

    private fun openSettingsIfPresent() {
        val settingsNodes = composeRule.onAllNodes(
            hasContentDescription("Settings"),
        ).fetchSemanticsNodes()
        if (settingsNodes.isNotEmpty()) {
            composeRule.onNodeWithContentDescription("Settings").performClick()
            composeRule.waitForIdle()
        }
    }

    private fun verifyOrientationAndRecreation(device: UiDevice) {
        device.setOrientationLeft()
        composeRule.waitForIdle()
        device.setOrientationNatural()
        composeRule.waitForIdle()
        composeRule.activityRule.scenario.recreate()
        composeRule.waitForIdle()
        dismissOnboardingIfPresent()
        composeRule.onNodeWithText("Highlights").assertIsDisplayed()
    }
}
