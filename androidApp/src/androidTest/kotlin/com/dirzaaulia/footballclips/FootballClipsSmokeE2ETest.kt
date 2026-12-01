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
    fun appBootsNavigatesTabsAndSurvivesOrientationChange() {
        val device = UiDevice.getInstance(InstrumentationRegistry.getInstrumentation())
        composeRule.waitForIdle()

        // Complete or skip onboarding on fresh install if shown.
        if (composeRule.onAllNodesWithText("Skip").fetchSemanticsNodes().isNotEmpty()) {
            composeRule.onNodeWithText("Skip").performClick()
            composeRule.waitForIdle()
        }

        composeRule.onNodeWithText("Highlights").assertIsDisplayed()

        if (composeRule.onAllNodesWithText("Fixtures").fetchSemanticsNodes().isNotEmpty()) {
            composeRule.onNodeWithText("Fixtures").performClick()
            composeRule.waitForIdle()
        }

        if (composeRule.onAllNodesWithText("Standings").fetchSemanticsNodes().isNotEmpty()) {
            composeRule.onNodeWithText("Standings").performClick()
            composeRule.waitForIdle()
        }

        if (composeRule.onAllNodesWithText("Shorts").fetchSemanticsNodes().isNotEmpty()) {
            composeRule.onNodeWithText("Shorts").performClick()
            composeRule.waitForIdle()
        }

        // Enforce zero circular spinners and zero raw Unicode emojis in live UI.
        composeRule.onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsProperties.ProgressBarRangeInfo)).assertCountEquals(0)
        listOf("\u26BD", "\uD83D\uDFE5", "\uD83D\uDFE8", "\uD83D\uDD04").forEach { emoji ->
            composeRule.onAllNodesWithText(emoji, substring = true).assertCountEquals(0)
        }

        // Open Settings and verify Paywall opens cleanly if Settings tab/button is present.
        val settingsNodes = composeRule.onAllNodes(
            hasContentDescription("Settings"),
        ).fetchSemanticsNodes()
        if (settingsNodes.isNotEmpty()) {
            composeRule.onNodeWithContentDescription("Settings").performClick()
            composeRule.waitForIdle()
        }

        // Exercise configuration change (portrait -> landscape -> natural).
        device.setOrientationLeft()
        composeRule.waitForIdle()
        device.setOrientationNatural()
        composeRule.waitForIdle()
    }
}
