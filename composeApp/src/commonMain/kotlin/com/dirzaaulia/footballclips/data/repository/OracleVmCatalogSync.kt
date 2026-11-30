package com.dirzaaulia.footballclips.data.repository

import com.dirzaaulia.footballclips.data.model.NetworkResult
import com.dirzaaulia.footballclips.data.model.remote.BigLeague
import com.dirzaaulia.footballclips.data.model.remote.CatalogPageDto
import com.dirzaaulia.footballclips.data.model.remote.MatchDto
import com.dirzaaulia.footballclips.data.model.remote.StandingDto
import com.dirzaaulia.footballclips.data.model.remote.SupportedClub
import io.ktor.client.HttpClient
import io.ktor.client.call.body
import io.ktor.client.request.HttpRequestBuilder
import io.ktor.client.request.get
import io.ktor.client.request.header
import io.ktor.client.request.parameter
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.http.ContentType
import io.ktor.http.contentType
import kotlinx.coroutines.CancellationException

internal fun HttpRequestBuilder.optionalPostgrestAuth(apiKey: String) {
    if (apiKey.isNotBlank()) {
        header("apikey", apiKey)
        header("Authorization", "Bearer $apiKey")
    }
}

internal suspend fun fetchSingleMatchWithTactics(
    client: HttpClient,
    databaseUrl: String,
    apiKey: String,
    id: Long,
    espnSummaryRepository: EspnSummaryRepository?,
    competitions: List<BigLeague>,
): NetworkResult<MatchDto> = try {
    val response = client.get("$databaseUrl/rest/v1/matches") {
        optionalPostgrestAuth(apiKey)
        url {
            parameters.append("select", "*")
            parameters.append("id", "eq.$id")
        }
    }
    if (response.status.value == 200) {
        val match = response.body<List<MatchDto>>().firstOrNull()
        if (match == null) {
            NetworkResult.Error(404, "Match $id not found")
        } else {
            NetworkResult.Success(enrichTactics(match, espnSummaryRepository, competitions))
        }
    } else {
        NetworkResult.Error(response.status.value, "Failed to fetch match $id")
    }
} catch (e: CancellationException) {
    throw e
} catch (e: Exception) {
    NetworkResult.Exception(e)
}

private suspend fun enrichTactics(
    match: MatchDto,
    espnSummaryRepository: EspnSummaryRepository?,
    competitions: List<BigLeague>,
): MatchDto {
    val repo = espnSummaryRepository ?: return match
    if (match.formations != null && match.homeColor != null && match.awayColor != null) return match
    val compSlug = competitions.find { it.id.equals(match.competitionId, ignoreCase = true) }?.slug
    val summary = repo.getTacticalSummary(match.id, match.competitionId, compSlug)
    return match.copy(
        formations = match.formations ?: summary.formations,
        statistics = match.statistics ?: summary.statistics,
        homeColor = match.homeColor ?: summary.homeColor ?: summary.formations?.home?.color,
        awayColor = match.awayColor ?: summary.awayColor ?: summary.formations?.away?.color,
    )
}

internal suspend fun fetchHighlightFeedPage(
    client: HttpClient,
    competition: String?,
    season: Int,
    cursor: String?,
    query: String,
): NetworkResult<CatalogPageDto> = try {
    val response = client.get("https://fc-edge-proxy.dirzaaulia11.workers.dev/api/v2/feed") {
        parameter("limit", 20)
        if (query.isNotBlank()) parameter("q", query)
        parameter("season", season)
        competition?.let { parameter("competition", it) }
        cursor?.let { parameter("cursor", it) }
        parameter("include_unavailable", "true")
    }
    if (response.status.value == 200) {
        NetworkResult.Success(response.body())
    } else {
        NetworkResult.Error(response.status.value, "Highlights unavailable; retry this page.")
    }
} catch (e: CancellationException) {
    throw e
} catch (e: Exception) {
    NetworkResult.Exception(e)
}

internal suspend fun fetchStandingsCatalog(
    client: HttpClient,
    databaseUrl: String,
    apiKey: String,
    competitionId: String,
    season: Int?,
): NetworkResult<List<StandingDto>> = try {
    val effSeason = season ?: 2026
    val response = client.get("$databaseUrl/rest/v1/standings") {
        optionalPostgrestAuth(apiKey)
        url {
            parameters.append("select", "*")
            val filter = if (competitionId.equals("INTL", ignoreCase = true)) INTL_CODES_FILTER else "ilike.$competitionId"
            parameters.append("competition_code", filter)
            parameters.append("season", "eq.$effSeason")
            parameters.append("order", "position.asc")
        }
    }
    if (response.status.value == 200) NetworkResult.Success(response.body())
    else NetworkResult.Error(response.status.value, "Error fetching standings")
} catch (e: CancellationException) {
    throw e
} catch (e: Exception) {
    NetworkResult.Exception(e)
}

internal suspend fun fetchLiveMatchesCatalog(
    client: HttpClient,
    databaseUrl: String,
    apiKey: String,
): NetworkResult<List<MatchDto>> = try {
    val response = client.get("$databaseUrl/rest/v1/matches") {
        optionalPostgrestAuth(apiKey)
        url {
            parameters.append("select", MATCH_SELECT_COLUMNS)
            parameters.append("or", "(status.eq.IN_PLAY,status.eq.PAUSED,status.eq.LIVE)")
            parameters.append("order", "utc_date.asc,id.asc")
            parameters.append("limit", "50")
        }
    }
    if (response.status.value == 200) NetworkResult.Success(response.body())
    else NetworkResult.Error(response.status.value, "Error fetching live matches")
} catch (e: CancellationException) {
    throw e
} catch (e: Exception) {
    NetworkResult.Exception(e)
}

internal suspend fun fetchCompetitionsCatalog(
    client: HttpClient,
    databaseUrl: String,
    apiKey: String,
): List<BigLeague>? = try {
    val response = client.get("$databaseUrl/rest/v1/competitions") {
        optionalPostgrestAuth(apiKey)
        url {
            parameters.append("select", "*")
            parameters.append("order", "display_order.asc")
        }
    }
    if (response.status.value == 200) response.body<List<BigLeague>>().takeIf { it.isNotEmpty() } else null
} catch (e: CancellationException) {
    throw e
} catch (_: Exception) {
    null
}

internal suspend fun fetchSupportedClubsCatalog(
    client: HttpClient,
    databaseUrl: String,
    apiKey: String,
): List<SupportedClub>? = try {
    val response = client.get("$databaseUrl/rest/v1/supported_clubs") {
        optionalPostgrestAuth(apiKey)
        url {
            parameters.append("select", "id,name,short_name,competition_code,competition_name,crest_url,aliases")
            parameters.append("order", "name.asc")
        }
    }
    if (response.status.value == 200) response.body<List<SupportedClub>>().takeIf { it.isNotEmpty() } else null
} catch (e: CancellationException) {
    throw e
} catch (_: Exception) {
    null
}

internal suspend fun submitHighlightReport(
    client: HttpClient,
    apiGatewayUrl: String,
    report: HighlightReportDto,
): NetworkResult<Unit> = try {
    val response = client.post("${apiGatewayUrl.trimEnd('/')}/v1/reports") {
        contentType(ContentType.Application.Json)
        setBody(report)
    }
    if (response.status.value in 200..299) NetworkResult.Success(Unit)
    else NetworkResult.Error(response.status.value, "Failed to submit report")
} catch (e: CancellationException) {
    throw e
} catch (e: Exception) {
    NetworkResult.Exception(e)
}
