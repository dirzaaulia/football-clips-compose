package com.dirzaaulia.footballclips.matrix

import com.dirzaaulia.footballclips.data.billing.CustomerInfoModel
import com.dirzaaulia.footballclips.data.model.HighlightUiItem
import com.dirzaaulia.footballclips.data.model.remote.BigLeague
import com.dirzaaulia.footballclips.data.model.remote.Profile
import com.dirzaaulia.footballclips.data.model.remote.StandingDto
import com.dirzaaulia.footballclips.data.model.remote.SupportedClub
import com.dirzaaulia.footballclips.domain.model.FootballShort
import com.dirzaaulia.footballclips.domain.model.Match
import com.dirzaaulia.footballclips.domain.model.PitchPlay
import com.dirzaaulia.footballclips.domain.model.StarterPlayer
import com.dirzaaulia.footballclips.ui.components.paywall.OfferingDisplayInfo
import com.dirzaaulia.footballclips.ui.score.DateOption

object UiTestFixtureFactory {

    fun sampleCompetitions(): List<BigLeague> = listOf(
        BigLeague(id = "PL", name = "Premier League", shortName = "PL", countryCode = "GB", leagueId = 39),
        BigLeague(id = "PD", name = "La Liga", shortName = "La Liga", countryCode = "ES", leagueId = 140),
        BigLeague(id = "CL", name = "UEFA Champions League", shortName = "UCL", type = "hybrid", leagueId = 2),
    )

    fun sampleClubs(): List<SupportedClub> = listOf(
        SupportedClub(id = "club_359", teamId = 359, name = "Arsenal", shortName = "ARS", competitionCode = "PL", competitionName = "Premier League"),
        SupportedClub(id = "club_363", teamId = 363, name = "Chelsea", shortName = "CHE", competitionCode = "PL", competitionName = "Premier League"),
        SupportedClub(id = "club_86", teamId = 86, name = "Real Madrid", shortName = "RMA", competitionCode = "PD", competitionName = "La Liga"),
    )

    fun sampleDates(): List<DateOption> = listOf(
        DateOption(displayDay = "Yesterday", displayDate = "28 Nov", date = "2026-11-28", isToday = false),
        DateOption(displayDay = "Today", displayDate = "29 Nov", date = "2026-11-29", isToday = true),
        DateOption(displayDay = "Tomorrow", displayDate = "30 Nov", date = "2026-11-30", isToday = false),
    )

    fun sampleFinishedHighlightMatch(): Match = Match(
        id = 401915001L,
        competitionId = "PL",
        competitionName = "Premier League",
        utcDate = "2026-11-28T16:30:00Z",
        status = "FINISHED",
        matchday = 13,
        homeTeamName = "Arsenal",
        homeTeamCrest = null,
        awayTeamName = "Chelsea",
        awayTeamCrest = null,
        homeScore = 3,
        awayScore = 1,
        highlightVideoId = "dQw4w9WgXcQ",
        season = 2026,
        editorialHeadline = "Arsenal Press High to Seal London Derby",
        editorialStory = "Clinical finishing in the second half decided the derby.",
    )

    fun sampleLiveMatch(): Match = Match(
        id = 401915002L,
        competitionId = "CL",
        competitionName = "UEFA Champions League",
        utcDate = "2026-11-29T20:00:00Z",
        status = "IN_PLAY",
        matchday = 5,
        homeTeamName = "Real Madrid",
        homeTeamCrest = null,
        awayTeamName = "Bayern Munich",
        awayTeamCrest = null,
        homeScore = 2,
        awayScore = 2,
        displayClock = "78'",
        highlightVideoId = null,
        season = 2026,
    )

    fun sampleUpcomingMatch(): Match = Match(
        id = 401915003L,
        competitionId = "PD",
        competitionName = "La Liga",
        utcDate = "2026-11-30T20:00:00Z",
        status = "TIMED",
        matchday = 15,
        homeTeamName = "Barcelona",
        homeTeamCrest = null,
        awayTeamName = "Atletico Madrid",
        awayTeamCrest = null,
        homeScore = null,
        awayScore = null,
        highlightVideoId = null,
        season = 2026,
    )

    fun sampleMatches(): List<Match> = listOf(
        sampleFinishedHighlightMatch(),
        sampleLiveMatch(),
        sampleUpcomingMatch(),
    )

    fun sampleHighlightItems(): List<HighlightUiItem> =
        sampleMatches().map { HighlightUiItem.OracleMatch(it) }

    fun sampleStandings(): List<StandingDto> = listOf(
        StandingDto(1, 359, "Arsenal", playedGames = 13, won = 10, draw = 2, lost = 1, points = 32, goalsFor = 29, goalsAgainst = 10, goalDifference = 19, competitionId = "PL", teamShortName = "ARS", form = "WWDWW"),
        StandingDto(2, 363, "Chelsea", playedGames = 13, won = 9, draw = 2, lost = 2, points = 29, goalsFor = 26, goalsAgainst = 13, goalDifference = 13, competitionId = "PL", teamShortName = "CHE", form = "WWLWW"),
        StandingDto(3, 50, "Liverpool", playedGames = 13, won = 8, draw = 3, lost = 2, points = 27, goalsFor = 24, goalsAgainst = 14, goalDifference = 10, competitionId = "PL", teamShortName = "LIV", form = "DWWLW"),
    )

    fun sampleShort(): FootballShort = FootballShort(
        id = "short_1",
        youtubeVideoId = "abc123Short",
        title = "Last-Minute Winner from Zone 14!",
        channelId = "UC_Arsenal",
        channelName = "Arsenal Official",
        clubId = 359,
        thumbnailUrl = "",
        durationSeconds = 42,
        likeCount = 12800,
        isFeatured = true,
        publishedAt = "2026-11-28T19:00:00Z",
    )

    fun samplePitchPlays(): List<PitchPlay> = listOf(
        PitchPlay("p1", "18'", 1, "Shot", "Shot On Target", "Saka shot saved", "Arsenal", "B. Saka", xPercent = 82f, yPercent = 34f, targetXPercent = 98f, targetYPercent = 48f),
        PitchPlay("p2", "64'", 2, "Goal", "Goal Scored", "Odegaard curled top corner", "Arsenal", "M. Odegaard", "D. Rice", xPercent = 76f, yPercent = 49f, targetXPercent = 100f, targetYPercent = 46f),
    )

    fun sampleStarters(): List<StarterPlayer> = listOf(
        StarterPlayer("D. Raya", "22", "G"),
        StarterPlayer("W. Saliba", "2", "D"),
        StarterPlayer("Gabriel", "6", "D"),
        StarterPlayer("B. White", "4", "D"),
        StarterPlayer("D. Rice", "41", "M"),
        StarterPlayer("M. Odegaard", "8", "M"),
        StarterPlayer("B. Saka", "7", "F"),
    )

    fun sampleProfile(): Profile = Profile(
        id = "usr_123",
        isPremium = false,
        email = "fan@footballclips.app",
        displayName = "Dirza",
    )

    fun sampleOfferingDisplayInfo(price: String = "Rp 29.000"): OfferingDisplayInfo =
        OfferingDisplayInfo(price = price, rcPackage = "remove_ads_lifetime")

    fun sampleCustomerInfo(isActive: Boolean): CustomerInfoModel = CustomerInfoModel(
        platform = "Google Play Store",
        userId = if (isActive) "usr_pro_1" else "\$RCAnonymousID:abc",
        isActive = isActive,
        isAnonymous = !isActive,
    )
}
