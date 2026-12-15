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
        assertEquals(1L, row.matchId)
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
        assertEquals(2L, row.matchId)
        assertEquals("CL", row.leagueCode)
        assertEquals("vs", row.scoreText)
        assertEquals("UPCOMING", row.badgeText)
        assertFalse(row.isLive)
    }

    @Test
    fun buildSortedWidgetRows_prioritizesLiveMatchesAndHandlesMalformedJson() {
        val raw = """
            [
              {"id":10,"competition_id":"PD","home_team_name":"Barcelona","away_team_name":"Sevilla","home_score":2,"away_score":0,"status":"FINISHED"},
              {"id":20,"competition_id":"PL","home_team_name":"Arsenal","away_team_name":"Chelsea","home_score":1,"away_score":1,"status":"IN_PLAY","display_clock":"54'"},
              {"id":30,"competition_id":"CL","home_team_name":"Inter","away_team_name":"Milan","home_score":0,"away_score":0,"status":"PAUSED","display_clock":"HT"}
            ]
        """.trimIndent()
        val sorted = buildSortedWidgetRows(raw, limit = 2)
        assertEquals(2, sorted.size)
        assertTrue(sorted[0].isLive)
        assertEquals(20L, sorted[0].matchId)
        assertTrue(sorted[1].isLive)
        assertEquals(30L, sorted[1].matchId)
        assertTrue(buildSortedWidgetRows("not-json").isEmpty())
        assertTrue(buildSortedWidgetRows("").isEmpty())
    }

    @Test
    fun formatWidgetMatchRow_truncatesLongTeamNamesAndFallsBackToFcCode() {
        val row = formatWidgetMatchRow(
            WidgetMatchRecord(
                homeTeamName = "Wolverhampton Wanderers",
                awayTeamName = "Brighton and Hove Albion",
                status = "FINISHED",
                homeScore = 3,
                awayScore = 1,
            ),
        )
        assertEquals("FC", row.leagueCode)
        assertEquals("Wolverhampto v Brighton and", row.matchupText)
        assertEquals("FT", row.badgeText)
        assertEquals("3 - 1", row.scoreText)
    }

    @Test
    fun buildSortedWidgetRows_defaultsToFiveRowsAndKeepsOrderWithinGroups() {
        val raw = (1..8).joinToString(prefix = "[", postfix = "]") { id ->
            val status = if (id == 7) "IN_PLAY" else "FINISHED"
            """{"id":$id,"competition_id":"PL","home_team_name":"A$id","away_team_name":"B$id","status":"$status"}"""
        }
        val rows = buildSortedWidgetRows(raw)
        assertEquals(DEFAULT_WIDGET_ROW_LIMIT, rows.size)
        assertEquals(listOf(7L, 1L, 2L, 3L, 4L), rows.map { it.matchId })
    }
}
