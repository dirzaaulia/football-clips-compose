package com.dirzaaulia.footballclips.data.repository

import com.dirzaaulia.footballclips.data.cache.InMemorySwrCache
import com.dirzaaulia.footballclips.data.constants.DatabaseConstants
import com.dirzaaulia.footballclips.data.model.remote.AiTacticalBriefDto
import com.dirzaaulia.footballclips.data.model.remote.HeatmapPointDto
import com.dirzaaulia.footballclips.data.model.remote.MatchTacticsDto
import com.dirzaaulia.footballclips.data.model.remote.ShotEventDto
import com.dirzaaulia.footballclips.data.model.remote.TacticsTeamMetaDto
import com.dirzaaulia.footballclips.data.model.remote.TeamStatRowDto
import com.dirzaaulia.footballclips.data.model.remote.XGSummaryDto
import com.dirzaaulia.footballclips.domain.model.Match
import com.dirzaaulia.footballclips.domain.model.MatchEvent
import io.ktor.client.HttpClient
import io.ktor.client.call.body
import io.ktor.client.request.get
import kotlinx.serialization.json.Json

interface MatchTacticsRepository {
    suspend fun getMatchTactics(match: Match): MatchTacticsDto
}

class MatchTacticsRepositoryImpl(
    private val client: HttpClient,
) : MatchTacticsRepository {

    private val json = Json { ignoreUnknownKeys = true }
    private val cache = InMemorySwrCache<Long, MatchTacticsDto>(ttlMillis = 120_000L)

    override suspend fun getMatchTactics(match: Match): MatchTacticsDto {
        if (!match.isLive) {
            cache.get(match.id)?.let { return it }
        }
        val baseUrl = DatabaseConstants.API_GATEWAY_URL.trimEnd('/')
        val url = "$baseUrl/v1/matches/${match.id}/tactics?code=${match.competitionId}"
        return try {
            val payload: String = client.get(url).body()
            val dto = json.decodeFromString<MatchTacticsDto>(payload)
            cache.put(match.id, dto)
            dto
        } catch (_: Exception) {
            cache.getStale(match.id) ?: buildFallbackTactics(match)
        }
    }
}

internal fun buildFallbackTactics(match: Match): MatchTacticsDto {
    val spatialShots = buildFallbackShots(match)
    val homeShots = countTeamShots(match, isHome = true, spatialShots = spatialShots)
    val awayShots = countTeamShots(match, isHome = false, spatialShots = spatialShots)
    val hasStats = (match.statistics?.get("home")?.size ?: 0) >= 2
    val tier = when {
        spatialShots.size >= 3 -> "TIER_1_SPATIAL"
        hasStats -> "TIER_2_BOXSCORE"
        else -> "TIER_3_BASIC"
    }

    return MatchTacticsDto(
        matchId = match.id,
        competitionCode = match.competitionId,
        status = match.status,
        homeTeam = TacticsTeamMetaDto(
            id = "home_${match.id}",
            name = match.homeTeamName,
            color = match.homeColor ?: "#DFFF00",
            score = match.homeScore ?: 0,
            formation = match.formations?.home?.formation,
        ),
        awayTeam = TacticsTeamMetaDto(
            id = "away_${match.id}",
            name = match.awayTeamName,
            color = match.awayColor ?: "#38BDF8",
            score = match.awayScore ?: 0,
            formation = match.formations?.away?.formation,
        ),
        dataTier = tier,
        xgModelVersion = "client-fallback-v1",
        xgSummary = XGSummaryDto(
            home = 0.0,
            away = 0.0,
            homeShots = homeShots,
            awayShots = awayShots,
            isEstimated = true,
        ),
        shotMap = spatialShots,
        heatmapPoints = spatialShots.map { shot ->
            HeatmapPointDto(
                x = shot.x,
                y = shot.y,
                side = shot.side,
                weight = if (shot.isGoal) 1.0 else 0.8,
                minute = shot.minute,
            )
        },
        teamStats = buildFallbackStatRows(match),
        aiTacticalBrief = buildFallbackBrief(match = match, tier = tier),
    )
}

private fun buildFallbackShots(match: Match): List<ShotEventDto> {
    return match.events.orEmpty()
        .filter { it.xCoord != null && it.yCoord != null && isShotEvent(it) }
        .mapIndexed { idx, ev -> ev.toShotDto(match = match, index = idx) }
}

private fun isShotEvent(ev: MatchEvent): Boolean {
    val label = "${ev.type.orEmpty()} ${ev.typeText.orEmpty()}".lowercase()
    if (label.contains("goal kick") || label.contains("goalkeeper")) return false
    return ev.scoringPlay || label.contains("shot") || label.contains("attempt") ||
        (label.contains("goal") && !label.contains("kick"))
}

private fun MatchEvent.toShotDto(match: Match, index: Int): ShotEventDto {
    val isAway = side.equals("away", ignoreCase = true)
    val minuteVal = clock.orEmpty().filter { it.isDigit() }.toIntOrNull() ?: 0
    return ShotEventDto(
        id = id ?: "shot_$index",
        minute = minuteVal,
        clock = clock ?: "${minuteVal}'",
        period = period ?: 1,
        side = if (isAway) "away" else "home",
        teamName = if (isAway) match.awayTeamName else match.homeTeamName,
        player = player.ifBlank { "Unknown Player" },
        assist = assist,
        x = xCoord?.toDouble() ?: 50.0,
        y = yCoord?.toDouble() ?: 50.0,
        targetX = targetXCoord?.toDouble(),
        targetY = targetYCoord?.toDouble(),
        xg = 0.0,
        isGoal = scoringPlay,
        isOnTarget = scoringPlay || typeText.orEmpty().contains("saved", ignoreCase = true),
        isBigChance = scoringPlay,
        outcome = if (scoringPlay) "goal" else "shot",
    )
}

private fun countTeamShots(match: Match, isHome: Boolean, spatialShots: List<ShotEventDto>): Int {
    val sideKey = if (isHome) "home" else "away"
    val fromBoxscore = match.statistics?.get(sideKey)?.get("totalShots")?.toIntOrNull()
    return fromBoxscore ?: spatialShots.count { it.side == sideKey }
}

private fun buildFallbackStatRows(match: Match): List<TeamStatRowDto> {
    val h = match.statistics?.get("home").orEmpty()
    val a = match.statistics?.get("away").orEmpty()
    return h.keys.intersect(a.keys).map { key ->
        val hv = h[key].orEmpty()
        val av = a[key].orEmpty()
        TeamStatRowDto(
            key = key,
            label = key,
            homeValue = hv,
            awayValue = av,
            homeNumeric = hv.replace("%", "").toDoubleOrNull(),
            awayNumeric = av.replace("%", "").toDoubleOrNull(),
        )
    }
}

private fun buildFallbackBrief(match: Match, tier: String): AiTacticalBriefDto {
    val summary = if (tier == "TIER_1_SPATIAL") {
        "Built from available spatial match events."
    } else {
        "Match summary; detailed pitch positions are unavailable for this competition."
    }
    return AiTacticalBriefDto(
        source = "deterministic_grounded",
        headline = "${match.homeTeamName} ${match.homeScore ?: 0}-${match.awayScore ?: 0} ${match.awayTeamName}",
        summary = summary,
    )
}
