package com.dirzaaulia.footballclips.ui

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import com.dirzaaulia.footballclips.data.model.remote.MatchTacticsDto
import com.dirzaaulia.footballclips.ui.score.companion.PitchRadarDeck
import com.dirzaaulia.footballclips.util.resolveDistinctTeamColors
import org.junit.Assert.assertNotEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class PitchRadarDeckUiTest {

    @get:Rule
    val composeRule = createComposeRule()

    @Test
    fun distinctTeamColorsSeparatesIdenticalColors() {
        val (home, away) = resolveDistinctTeamColors(Color.White, Color.White)
        assertNotEquals(home, away)

        val (redHome, redAway) = resolveDistinctTeamColors(Color(0xFFEF0107), Color(0xFFC8102E))
        assertNotEquals(redHome, redAway)
    }

    @Test
    fun tier2MatchHidesUnavailableSpatialTabs() {
        val tier2 = MatchTacticsDto(
            matchId = 401878749L,
            dataTier = "TIER_2_BOXSCORE",
        )
        composeRule.setContent {
            PitchRadarDeck(
                plays = emptyList(),
                tactics = tier2,
                homeTeam = "Tottenham",
                awayTeam = "Fulham",
                homeColor = Color.White,
                awayColor = Color.White,
            )
        }
        composeRule.onNodeWithText("Shots").assertDoesNotExist()
        composeRule.onNodeWithText("Heat").assertDoesNotExist()
        composeRule.onNodeWithText("Passes").assertDoesNotExist()
        composeRule.onNodeWithText("Control").assertDoesNotExist()
        composeRule.onNodeWithText("Replay").assertDoesNotExist()
    }
}
