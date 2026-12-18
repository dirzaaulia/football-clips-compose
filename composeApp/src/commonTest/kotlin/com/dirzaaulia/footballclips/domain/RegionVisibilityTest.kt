package com.dirzaaulia.footballclips.domain

import com.dirzaaulia.footballclips.domain.model.AltVideo
import com.dirzaaulia.footballclips.domain.model.Match
import com.dirzaaulia.footballclips.domain.model.RegionRestriction
import com.dirzaaulia.footballclips.domain.model.isWatchableIn
import kotlin.test.Test
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class RegionVisibilityTest {
    private val ukOnly = RegionRestriction(allowed = listOf("GB", "IE"))

    private fun match(
        backupId: String?,
        backup: RegionRestriction?,
        alts: List<AltVideo> = emptyList(),
    ) = Match(
        id = 401932187,
        competitionId = "EFL",
        competitionName = "Carabao Cup",
        utcDate = "2026-12-16T20:00:00Z",
        status = "FINISHED",
        matchday = null,
        homeTeamName = "Liverpool",
        homeTeamCrest = null,
        awayTeamName = "AFC Bournemouth",
        awayTeamCrest = null,
        homeScore = 4,
        awayScore = 2,
        highlightVideoId = "sky",
        youtubeRegionInfo = ukOnly,
        backupHighlightVideoId = backupId,
        backupYoutubeRegionInfo = backup,
        altVideos = alts,
    )

    @Test
    fun `hides a highlight blocked for the user without a usable backup`() {
        assertFalse(match(backupId = null, backup = null).isWatchableIn("ID"))
        assertFalse(match(backupId = "other", backup = ukOnly).isWatchableIn("ID"))
    }

    @Test
    fun `keeps a highlight rescued by the backup or with an unknown country`() {
        assertTrue(match(backupId = "club", backup = null).isWatchableIn("ID"))
        assertTrue(match(backupId = null, backup = null).isWatchableIn("GB"))
        assertTrue(match(backupId = null, backup = null).isWatchableIn(""))
    }

    @Test
    fun `an alternate open in the country keeps the highlight visible`() {
        val alt = AltVideo("jp", RegionRestriction(allowed = listOf("JP")))
        assertTrue(match(backupId = null, backup = null, alts = listOf(alt)).isWatchableIn("JP"))
        assertFalse(match(backupId = null, backup = null, alts = listOf(alt)).isWatchableIn("ID"))
    }
}
