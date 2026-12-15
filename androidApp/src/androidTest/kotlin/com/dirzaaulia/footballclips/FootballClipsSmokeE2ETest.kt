package com.dirzaaulia.footballclips

import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.printToString
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.UiDevice
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class FootballClipsSmokeE2ETest {

    private companion object {
        const val MAX_LINE_CHARS = 90
    }

    @get:Rule
    val composeRule = createAndroidComposeRule<MainActivity>()

    @Test
    fun appBootsNavigatesTabsAndSurvivesOrientationAndRecreation() {
        val device = UiDevice.getInstance(InstrumentationRegistry.getInstrumentation())
        composeRule.waitForIdle()
        dismissOnboardingIfPresent()
        navigatePrimaryTabs()
        assertUiHygieneInvariants()
        openSettingsAndVerifyLegalLinks()
        verifyOrientationAndRecreation(device)
    }

    private fun describeAllRoots(): String {
        val roots = composeRule.onAllNodes(isRoot())
        return (0 until roots.fetchSemanticsNodes().size)
            .joinToString("\n---\n") { index ->
                roots[index].printToString(maxDepth = 40).lines()
                    .filter { it.contains("Text =") || it.contains("ContentDescription =") }
                    .joinToString("\n") { it.trim().takeLast(MAX_LINE_CHARS) }
            }
    }

    private fun dismissOnboardingIfPresent() {
        if (composeRule.onAllNodesWithText("Skip").fetchSemanticsNodes().isNotEmpty()) {
            composeRule.onNodeWithText("Skip").performClick()
            composeRule.waitForIdle()
        }
        // The notification prompt sheet opens on first launch and covers the navigation.
        if (composeRule.onAllNodesWithText("Maybe Later").fetchSemanticsNodes().isNotEmpty()) {
            composeRule.onNodeWithText("Maybe Later").performClick()
            composeRule.waitForIdle()
        }
    }

    private fun navigatePrimaryTabs() {
        navTab("Highlights").assertIsDisplayed()
        listOf("Fixtures", "Shorts", "Standings").forEach { tab ->
            navTab(tab).assertIsDisplayed().performClick()
            composeRule.waitForIdle()
        }
    }

    // A label can also appear as a heading or in a hidden layout variant, so pick the clickable
    // node that is actually on screen.
    private fun navTab(label: String): SemanticsNodeInteraction = visibleClickable(
        (hasText(label) or hasContentDescription(label)) and hasClickAction(),
        label,
    )

    private fun visibleClickable(matcher: SemanticsMatcher, label: String): SemanticsNodeInteraction {
        val matches = composeRule.onAllNodes(matcher)
        val count = matches.fetchSemanticsNodes().size
        return (0 until count)
            .map { matches[it] }
            .firstOrNull { runCatching { it.assertIsDisplayed() }.isSuccess }
            ?: error("No visible '$label'. UI trees:\n${describeAllRoots()}")
    }

    private fun describeAllRoots(): String {
        val roots = composeRule.onAllNodes(isRoot())
        return (0 until roots.fetchSemanticsNodes().size)
            .joinToString("\n---\n") { index ->
                roots[index].printToString(maxDepth = 40).lines()
                    .filter { it.contains("Text =") || it.contains("ContentDescription =") }
                    .joinToString("\n") { it.trim().takeLast(MAX_LINE_CHARS) }
            }
    }

    private fun dismissOnboardingIfPresent() {
        if (composeRule.onAllNodesWithText("Skip").fetchSemanticsNodes().isNotEmpty()) {
            composeRule.onNodeWithText("Skip").performClick()
            composeRule.waitForIdle()
        }
        // The notification prompt sheet opens on first launch and covers the navigation.
        if (composeRule.onAllNodesWithText("Maybe Later").fetchSemanticsNodes().isNotEmpty()) {
            composeRule.onNodeWithText("Maybe Later").performClick()
            composeRule.waitForIdle()
        }
    }

    private fun navigatePrimaryTabs() {
        navTab("Highlights").assertIsDisplayed()
        listOf("Fixtures", "Shorts", "Standings").forEach { tab ->
            navTab(tab).assertIsDisplayed().performClick()
            composeRule.waitForIdle()
        }
    }

    // A tab label can also appear as a heading or in a hidden layout variant, so pick the
    // clickable node that is actually on screen.
    private fun navTab(label: String): SemanticsNodeInteraction {
        val matches = composeRule.onAllNodes((hasText(label) or hasContentDescription(label)) and hasClickAction())
        val count = matches.fetchSemanticsNodes().size
        return (0 until count)
            .map { matches[it] }
            .firstOrNull { runCatching { it.assertIsDisplayed() }.isSuccess }
            ?: error("No visible '$label' tab. UI trees:\n${describeAllRoots()}")
    }

    private fun assertUiHygieneInvariants() {
        composeRule.onAllNodes(
            SemanticsMatcher.keyIsDefined(SemanticsProperties.ProgressBarRangeInfo),
        ).assertCountEquals(0)
        listOf("\u26BD", "\uD83D\uDFE5", "\uD83D\uDFE8", "\uD83D\uDD04").forEach { emoji ->
            composeRule.onAllNodesWithText(emoji, substring = true).assertCountEquals(0)
        }
    }

    private fun openSettingsAndVerifyLegalLinks() {
        // The Settings shortcut lives in the Fixtures top bar.
        navTab("Fixtures").performClick()
        composeRule.waitForIdle()
        visibleClickable(hasContentDescription("Settings") and hasClickAction(), "Settings").performClick()
        composeRule.waitForIdle()
        composeRule.onNodeWithText("Privacy Policy & Terms").performScrollTo().assertIsDisplayed()
    }

    private fun verifyOrientationAndRecreation(device: UiDevice) {
        device.setOrientationLeft()
        composeRule.waitForIdle()
        device.setOrientationNatural()
        composeRule.waitForIdle()
        composeRule.activityRule.scenario.recreate()
        composeRule.waitForIdle()
        dismissOnboardingIfPresent()
        navTab("Highlights").assertIsDisplayed()
    }
}
