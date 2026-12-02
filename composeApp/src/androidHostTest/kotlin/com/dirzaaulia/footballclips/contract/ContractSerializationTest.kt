package com.dirzaaulia.footballclips.contract

import com.dirzaaulia.footballclips.data.affiliate.AffiliateOfferDto
import com.dirzaaulia.footballclips.data.model.remote.ClubDto
import com.dirzaaulia.footballclips.data.model.remote.CompetitionDto
import com.dirzaaulia.footballclips.data.model.remote.FootballShortDto
import com.dirzaaulia.footballclips.data.model.remote.MatchDto
import com.dirzaaulia.footballclips.data.model.remote.MatchPollDto
import com.dirzaaulia.footballclips.data.model.remote.MatchTacticsDto
import com.dirzaaulia.footballclips.data.model.remote.StandingDto
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

class ContractSerializationTest {

    private val json = Json { ignoreUnknownKeys = true }

    private fun readFixture(name: String): String {
        val candidates = listOf(
            File("openspec/specs/contracts/fixtures/$name"),
            File("../openspec/specs/contracts/fixtures/$name"),
        )
        val file = candidates.firstOrNull { it.exists() }
            ?: error("Could not locate fixture $name from ${File(".").absolutePath}")
        return file.readText()
    }

    @Test
    fun goldenContractFixtures_deserializeIntoRemoteDtos() {
        val match = json.decodeFromString<MatchDto>(readFixture("match.json"))
        assertEquals(401841330L, match.id)
        assertEquals("PL", match.competitionId)
        assertEquals("FINISHED", match.status)
        assertTrue(match.youtubeRegionInfo?.allowed?.contains("ID") == true)

        val standing = json.decodeFromString<StandingDto>(readFixture("standing.json"))
        assertEquals("PL", standing.competitionId)
        assertEquals(1, standing.position)
        assertEquals(32, standing.points)

        val club = json.decodeFromString<ClubDto>(readFixture("club.json"))
        assertEquals("pl_arsenal_359", club.id)
        assertEquals(359, club.teamId)
        assertTrue(club.isActive)

        val competition = json.decodeFromString<CompetitionDto>(readFixture("competition.json"))
        assertEquals("PL", competition.id)
        assertEquals("premier-league", competition.slug)
        assertEquals(1, competition.displayOrder)

        val short = json.decodeFromString<FootballShortDto>(readFixture("short.json"))
        assertEquals("abc123XYZ89", short.youtubeVideoId)
        assertEquals(42, short.durationSeconds)

        val tactics = json.decodeFromString<MatchTacticsDto>(readFixture("match-tactics.json"))
        assertEquals(401879255L, tactics.matchId)
        assertEquals("TIER_1_SPATIAL", tactics.dataTier)
        assertEquals(2, tactics.shotMap.size)
        assertTrue(tactics.zoneControl.available)
        assertEquals("Bukayo Saka", tactics.playerRatings.first().name)

        val poll = json.decodeFromString<MatchPollDto>(readFixture("match-poll.json"))
        assertEquals(401879255L, poll.matchId)
        assertEquals(1000, poll.totalVotes)
        assertEquals("Bukayo Saka", poll.motmCandidates.first().playerName)

        val offer = json.decodeFromString<AffiliateOfferDto>(readFixture("affiliate-offer.json"))
        assertEquals("amazon", offer.network)
        assertEquals("Shop Gear", offer.cta)
        assertEquals("US", offer.countryCode)
        assertTrue(offer.isSponsored)
    }
}
