package com.dirzaaulia.footballclips.screenshots

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dirzaaulia.footballclips.data.model.remote.StandingDto
import com.dirzaaulia.footballclips.matrix.CanonicalWindowProfile
import com.dirzaaulia.footballclips.ui.components.ad.FirstPartyFallbackAdCard
import com.dirzaaulia.footballclips.ui.score.components.StandingRow
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = SCREENSHOT_QUALIFIERS)
class StandingsRowVisualTest {

    @get:Rule
    val composeRule = createComposeRule()

    @Test
    fun standingRowWidths_andHouseAdRotation() {
        val cases = listOf(
            MatrixSnapshotCase(name = "standings_row_widths", profile = CanonicalWindowProfile.COMPACT_PHONE, darkTheme = true) {
                Column(modifier = Modifier.padding(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    StandingRowSample(320.dp, detailed = false)
                    StandingRowSample(344.dp, detailed = true)
                    StandingRowSample(360.dp, detailed = true)
                    StandingRowSample(400.dp, detailed = true)
                }
            },
            MatrixSnapshotCase(name = "house_ad_rotation", profile = CanonicalWindowProfile.COMPACT_PHONE, darkTheme = true) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    repeat(4) { FirstPartyFallbackAdCard(slotSeed = it, modifier = Modifier.fillMaxWidth()) }
                }
            },
        )
        captureMatrixSeries(composeRule, cases)
    }
}

@Composable
private fun StandingRowSample(width: Dp, detailed: Boolean) {
    Text("${width.value.toInt()}dp")
    StandingRow(
        standing = StandingDto(
            position = 4,
            teamName = "Borussia Mönchengladbach",
            playedGames = 15,
            won = 8,
            draw = 3,
            lost = 4,
            goalDifference = 12,
            points = 27,
            form = "W,D,L,W,W",
        ),
        totalTeams = 18,
        showDetailedStats = detailed,
        modifier = Modifier.width(width - 16.dp),
    )
}
