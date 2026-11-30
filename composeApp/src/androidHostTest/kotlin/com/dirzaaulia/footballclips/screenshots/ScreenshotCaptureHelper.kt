package com.dirzaaulia.footballclips.screenshots

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.test.junit4.ComposeContentTestRule
import androidx.compose.ui.test.onNodeWithTag
import com.dirzaaulia.footballclips.matrix.CanonicalWindowProfile
import com.dirzaaulia.footballclips.matrix.MatrixTestHost
import com.github.takahirom.roborazzi.captureRoboImage

internal const val SCREENSHOT_QUALIFIERS = "w1600dp-h900dp-mdpi"

internal data class MatrixSnapshotCase(
    val name: String,
    val profile: CanonicalWindowProfile,
    val fontScale: Float = 1.0f,
    val darkTheme: Boolean = true,
    val content: @Composable () -> Unit,
)

internal fun captureMatrixSeries(
    composeRule: ComposeContentTestRule,
    cases: List<MatrixSnapshotCase>,
) {
    if (cases.isEmpty()) return
    var activeIndex by mutableStateOf(0)
    composeRule.mainClock.autoAdvance = false
    composeRule.setContent {
        val current = cases[activeIndex]
        key(activeIndex) {
            MatrixTestHost(
                profile = current.profile,
                fontScale = current.fontScale,
                darkTheme = current.darkTheme,
                inspectionMode = true,
                content = current.content,
            )
        }
    }

    cases.indices.forEach { index ->
        composeRule.runOnIdle { activeIndex = index }
        repeat(3) {
            composeRule.mainClock.advanceTimeByFrame()
            composeRule.waitForIdle()
        }
        composeRule.onNodeWithTag("snapshot_root")
            .captureRoboImage("src/androidHostTest/snapshots/${cases[index].name}.png")
    }
}
