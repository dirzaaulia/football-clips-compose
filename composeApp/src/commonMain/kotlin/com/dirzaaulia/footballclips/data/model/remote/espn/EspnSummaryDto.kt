package com.dirzaaulia.footballclips.data.model.remote.espn

import com.dirzaaulia.footballclips.data.model.remote.FormationsDto
import com.dirzaaulia.footballclips.data.model.remote.StarterPlayerDto
import com.dirzaaulia.footballclips.data.model.remote.TeamFormationDto
import com.dirzaaulia.footballclips.domain.model.PitchPlay
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class EspnSummaryResponseDto(
    @SerialName("header") val header: EspnHeaderDto? = null,
    @SerialName("rosters") val rosters: List<EspnRosterDto>? = null,
    @SerialName("boxscore") val boxscore: EspnBoxscoreDto? = null,
    @SerialName("commentary") val commentary: List<EspnCommentaryDto>? = null,
) {
    fun getTeamColors(): Pair<String?, String?> {
        var home: String? = null
        var away: String? = null
        header?.competitions?.firstOrNull()?.competitors?.forEach { comp ->
            val c = comp.team?.color?.let { if (it.startsWith("#")) it else "#$it" }
            if (comp.homeAway?.equals("home", ignoreCase = true) == true) home = c
            else if (comp.homeAway?.equals("away", ignoreCase = true) == true) away = c
        }
        if (home == null || away == null) {
            boxscore?.teams?.forEachIndexed { idx, t ->
                val c = t.team?.color?.let { if (it.startsWith("#")) it else "#$it" }
                if (idx == 0 && home == null) home = c
                if (idx == 1 && away == null) away = c
            }
        }
        return Pair(home, away)
    }

    fun toFormationsDto(): FormationsDto? {
        val rosterList = rosters ?: return null
        val (hCol, aCol) = getTeamColors()
        var homeFormation: TeamFormationDto? = null
        var awayFormation: TeamFormationDto? = null

        for (item in rosterList) {
            val side = item.homeAway?.lowercase() ?: continue
            val starters = item.roster
                ?.filter { it.starter == true }
                ?.map { p ->
                    StarterPlayerDto(
                        name = p.athlete?.displayName ?: "Player",
                        jersey = p.jersey ?: "",
                        position = p.position?.abbreviation ?: "",
                    )
                }
                ?: emptyList()

            val fallbackColor = if (side == "home") hCol else aCol
            val uColor = item.uniform?.color?.let { if (it.startsWith("#")) it else "#$it" } ?: fallbackColor
            val formation = TeamFormationDto(
                formation = item.formation,
                color = uColor,
                starters = starters,
            )

            if (side == "home") homeFormation = formation
            else if (side == "away") awayFormation = formation
        }

        return if (homeFormation != null || awayFormation != null) {
            FormationsDto(home = homeFormation, away = awayFormation)
        } else {
            null
        }
    }

    fun toStatisticsMap(): Map<String, Map<String, String>>? {
        val teams = boxscore?.teams ?: return null
        val competitors = header?.competitions?.firstOrNull()?.competitors.orEmpty()
        val homeTeamId = competitors.firstOrNull { it.homeAway.equals("home", ignoreCase = true) }?.team?.id
        val awayTeamId = competitors.firstOrNull { it.homeAway.equals("away", ignoreCase = true) }?.team?.id
        val homeStats = mutableMapOf<String, String>()
        val awayStats = mutableMapOf<String, String>()

        for ((idx, teamObj) in teams.withIndex()) {
            val isHomeTeam = when {
                teamObj.homeAway.equals("home", ignoreCase = true) -> true
                teamObj.homeAway.equals("away", ignoreCase = true) -> false
                homeTeamId != null && teamObj.team?.id == homeTeamId -> true
                awayTeamId != null && teamObj.team?.id == awayTeamId -> false
                else -> idx == 0
            }
            val targetMap = if (isHomeTeam) homeStats else awayStats
            for (stat in teamObj.statistics.orEmpty()) {
                val name = stat.name ?: stat.label ?: continue
                val value = stat.displayValue ?: continue
                targetMap[name] = value
            }
        }

        return if (homeStats.isNotEmpty() || awayStats.isNotEmpty()) {
            mapOf("home" to homeStats, "away" to awayStats)
        } else {
            null
        }
    }

    fun toPitchPlays(homeTeamName: String, awayTeamName: String): List<PitchPlay> {
        val commentaryList = commentary ?: return emptyList()
        return commentaryList.mapNotNull { it.toPitchPlay(homeTeamName, awayTeamName) }
    }
}

@Serializable
data class EspnHeaderDto(@SerialName("competitions") val competitions: List<EspnHeaderCompetitionDto>? = null)

@Serializable
data class EspnHeaderCompetitionDto(@SerialName("competitors") val competitors: List<EspnHeaderCompetitorDto>? = null)

@Serializable
data class EspnHeaderCompetitorDto(
    @SerialName("homeAway") val homeAway: String? = null,
    @SerialName("team") val team: EspnTeamRefDto? = null,
)

@Serializable
data class EspnRosterDto(
    @SerialName("homeAway") val homeAway: String? = null,
    @SerialName("formation") val formation: String? = null,
    @SerialName("uniform") val uniform: EspnUniformDto? = null,
    @SerialName("roster") val roster: List<EspnRosterPlayerDto>? = null,
)

@Serializable
data class EspnUniformDto(@SerialName("color") val color: String? = null, @SerialName("alternateColor") val alternateColor: String? = null)

@Serializable
data class EspnRosterPlayerDto(
    @SerialName("starter") val starter: Boolean? = null,
    @SerialName("jersey") val jersey: String? = null,
    @SerialName("athlete") val athlete: EspnAthleteDto? = null,
    @SerialName("position") val position: EspnPositionDto? = null,
)

@Serializable
data class EspnAthleteDto(@SerialName("id") val id: String? = null, @SerialName("displayName") val displayName: String? = null, @SerialName("shortName") val shortName: String? = null)

@Serializable
data class EspnPositionDto(@SerialName("abbreviation") val abbreviation: String? = null, @SerialName("name") val name: String? = null)

@Serializable
data class EspnBoxscoreDto(@SerialName("teams") val teams: List<EspnBoxscoreTeamDto>? = null)

@Serializable
data class EspnBoxscoreTeamDto(
    @SerialName("homeAway") val homeAway: String? = null,
    @SerialName("team") val team: EspnTeamRefDto? = null,
    @SerialName("statistics") val statistics: List<EspnStatItemDto>? = null,
)

@Serializable
data class EspnStatItemDto(@SerialName("name") val name: String? = null, @SerialName("label") val label: String? = null, @SerialName("displayValue") val displayValue: String? = null)

@Serializable
data class EspnCommentaryDto(
    @SerialName("sequence") val sequence: Int? = null,
    @SerialName("text") val text: String? = null,
    @SerialName("time") val time: EspnClockDto? = null,
    @SerialName("play") val play: EspnPlayDto? = null,
)

@Serializable
data class EspnClockDto(@SerialName("displayValue") val displayValue: String? = null)

@Serializable
data class EspnPeriodDto(@SerialName("number") val number: Int? = null)

@Serializable
data class EspnPlayTypeDto(
    @SerialName("id") val id: String? = null,
    @SerialName("text") val text: String? = null,
    @SerialName("type") val type: String? = null,
)

@Serializable
data class EspnTeamRefDto(
    @SerialName("id") val id: String? = null,
    @SerialName("displayName") val displayName: String? = null,
    @SerialName("color") val color: String? = null,
    @SerialName("alternateColor") val alternateColor: String? = null,
)

@Serializable
data class EspnPlayDto(
    @SerialName("id") val id: String? = null,
    @SerialName("text") val text: String? = null,
    @SerialName("clock") val clock: EspnClockDto? = null,
    @SerialName("period") val period: EspnPeriodDto? = null,
    @SerialName("type") val type: EspnPlayTypeDto? = null,
    @SerialName("team") val team: EspnTeamRefDto? = null,
    @SerialName("participants") val participants: List<EspnRosterPlayerDto>? = null,
    @SerialName("fieldPositionX") val fieldPositionX: Float? = null,
    @SerialName("fieldPositionY") val fieldPositionY: Float? = null,
    @SerialName("fieldPosition2X") val fieldPosition2X: Float? = null,
    @SerialName("fieldPosition2Y") val fieldPosition2Y: Float? = null,
)
