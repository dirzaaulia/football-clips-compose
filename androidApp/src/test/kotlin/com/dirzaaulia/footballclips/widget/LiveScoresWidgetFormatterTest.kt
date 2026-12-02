package com.dirzaaulia.footballclips.widget

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class LiveScoresWidgetFormatterTest {

    @Test
    fun formatLiveMatchRow_usesLiveClockAndScore() {
        val row = formatWidgetMatchRow(
            WidgetMatchRecord(
                id = 1L,
                competitionId = "PL",
                homeTeamName = "Arsenal",
                awayTeamName = "Chelsea",
                homeScore = 2,
                awayScore = 1,
                status = "IN_PLAY",
                displayClock = "68'",
            ),
        )
        assertEquals("PL", row.leagueCode)
        assertEquals("2 - 1", row.scoreText)
        assertEquals("68'", row.badgeText)
        assertTrue(row.isLive)
    }

    @Test
    fun formatScheduledMatchRow_usesVsAndUpcoming() {
        val row = formatWidgetMatchRow(
            WidgetMatchRecord(
                id = 2L,
                competitionId = "CL",
                homeTeamName = "Real Madrid",
                awayTeamName = "Bayern Munich",
                status = "TIMED",
            ),
        )
        assertEquals("CL", row.leagueCode)
        assertEquals("vs", row.scoreText)
        assertEquals("UPCOMING", row.badgeText)
        assertFalse(row.isLive)
    }
}
