package com.dirzaaulia.footballclips.domain

import com.dirzaaulia.footballclips.domain.model.AltVideo
import com.dirzaaulia.footballclips.domain.model.RegionRestriction
import com.dirzaaulia.footballclips.domain.model.resolvePlayableVideoId
import kotlin.test.Test
import kotlin.test.assertEquals

class MatchPlaybackTest {
    private val worldwide = RegionRestriction(embeddable = true)
    private val noEmbed = RegionRestriction(embeddable = false)
    private val gbOnly = RegionRestriction(allowed = listOf("GB"), embeddable = true)

    @Test
    fun usesPrimaryWhenEmbeddable() {
        assertEquals("P", resolvePlayableVideoId("P", "B", "ID", worldwide, worldwide))
    }

    @Test
    fun usesBackupWhenPrimaryNotEmbeddable() {
        assertEquals("B", resolvePlayableVideoId("P", "B", "ID", noEmbed, worldwide))
    }

    @Test
    fun usesBackupWhenPrimaryBlockedInCountry() {
        assertEquals("B", resolvePlayableVideoId("P", "B", "ID", gbOnly, worldwide))
    }

    @Test
    fun keepsPrimaryWithoutBackupOrWhenAllBlocked() {
        assertEquals("P", resolvePlayableVideoId("P", null, "ID", noEmbed, null))
        assertEquals("P", resolvePlayableVideoId("P", "B", "ID", gbOnly, gbOnly))
    }

    @Test
    fun coversEveryEmbedCombination() {
        assertEquals("P", resolvePlayableVideoId("P", "B", "ID", worldwide, noEmbed))
        assertEquals("P", resolvePlayableVideoId("P", "B", "ID", noEmbed, noEmbed))
    }

    @Test
    fun neverPicksAVideoBlockedInTheCountry() {
        assertEquals("P", resolvePlayableVideoId("P", "B", "ID", noEmbed, gbOnly))
        assertEquals("B", resolvePlayableVideoId("P", "B", "ID", gbOnly, noEmbed))
    }

    private val alts = listOf(
        AltVideo("ES1", RegionRestriction(allowed = listOf("ES"), embeddable = false)),
        AltVideo("JP1", RegionRestriction(allowed = listOf("JP", "KR"), embeddable = true)),
    )

    @Test
    fun picksTheAlternateOpenInTheCountry() {
        assertEquals("JP1", resolvePlayableVideoId("P", "B", "JP", gbOnly, gbOnly, alts))
        assertEquals("ES1", resolvePlayableVideoId("P", "B", "ES", gbOnly, gbOnly, alts))
    }

    @Test
    fun keepsPrimaryFirstAndWhenEveryVideoIsBlocked() {
        assertEquals("P", resolvePlayableVideoId("P", "B", "GB", gbOnly, gbOnly, alts))
        assertEquals("P", resolvePlayableVideoId("P", "B", "BR", gbOnly, gbOnly, alts))
    }
}
