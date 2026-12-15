package com.dirzaaulia.footballclips.widget

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.longOrNull

internal const val DEFAULT_WIDGET_ROW_LIMIT = 5
private const val MAX_TEAM_NAME_CHARS = 12

internal data class WidgetMatchRecord(
    val id: Long = 0L,
    val competitionId: String = "",
    val homeTeamName: String = "",
    val awayTeamName: String = "",
    val homeScore: Int? = null,
    val awayScore: Int? = null,
    val status: String = "TIMED",
    val displayClock: String? = null,
)

internal data class WidgetRowModel(
    val matchId: Long = 0L,
    val leagueCode: String,
    val matchupText: String,
    val scoreText: String,
    val badgeText: String,
    val isLive: Boolean,
)

internal fun formatWidgetMatchRow(match: WidgetMatchRecord): WidgetRowModel {
    val normStatus = match.status.uppercase().replace(" ", "_")
    val isLive = normStatus in setOf("IN_PLAY", "PAUSED", "LIVE")
    val badge = when {
        isLive -> match.displayClock?.takeIf { it.isNotBlank() } ?: "LIVE"
        normStatus == "FINISHED" -> "FT"
        else -> "UPCOMING"
    }
    val score = if (match.homeScore != null && match.awayScore != null) {
        "${match.homeScore} - ${match.awayScore}"
    } else {
        "vs"
    }
    return WidgetRowModel(
        matchId = match.id,
        leagueCode = match.competitionId.ifBlank { "FC" },
        matchupText = "${match.homeTeamName.take(MAX_TEAM_NAME_CHARS)} v ${match.awayTeamName.take(MAX_TEAM_NAME_CHARS)}",
        scoreText = score,
        badgeText = badge,
        isLive = isLive,
    )
}

internal fun parseWidgetMatchRecords(rawJson: String): List<WidgetMatchRecord> {
    if (rawJson.isBlank()) return emptyList()
    return runCatching {
        Json.parseToJsonElement(rawJson).jsonArray.mapNotNull { elem ->
            val obj = elem as? JsonObject ?: return@mapNotNull null
            WidgetMatchRecord(
                id = obj["id"]?.jsonPrimitive?.longOrNull ?: 0L,
                competitionId = obj.strOrEmpty("competition_id"),
                homeTeamName = obj.strOrEmpty("home_team_name"),
                awayTeamName = obj.strOrEmpty("away_team_name"),
                homeScore = obj["home_score"]?.jsonPrimitive?.intOrNull,
                awayScore = obj["away_score"]?.jsonPrimitive?.intOrNull,
                status = obj.strOrEmpty("status").ifBlank { "TIMED" },
                displayClock = obj["display_clock"]?.jsonPrimitive?.content?.takeIf { it != "null" },
            )
        }
    }.getOrDefault(emptyList())
}

private fun JsonObject.strOrEmpty(key: String): String {
    val prim = this[key]?.jsonPrimitive ?: return ""
    return if (prim.isString) prim.content else ""
}

internal fun buildSortedWidgetRows(rawJson: String, limit: Int = DEFAULT_WIDGET_ROW_LIMIT): List<WidgetRowModel> = parseWidgetMatchRecords(rawJson)
    .map(::formatWidgetMatchRow)
    .sortedByDescending { it.isLive }
    .take(limit)
