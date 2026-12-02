package com.dirzaaulia.footballclips.data.repository

import com.dirzaaulia.footballclips.data.cache.InMemorySwrCache
import com.dirzaaulia.footballclips.data.constants.DatabaseConstants
import com.dirzaaulia.footballclips.data.model.NetworkResult
import com.dirzaaulia.footballclips.data.model.remote.BigLeague
import com.dirzaaulia.footballclips.data.model.remote.CatalogPageDto
import com.dirzaaulia.footballclips.data.model.remote.MatchDto
import com.dirzaaulia.footballclips.data.model.remote.StandingDto
import com.dirzaaulia.footballclips.data.model.remote.SupportedClub
import io.ktor.client.HttpClient
import io.ktor.client.call.body
import io.ktor.client.request.get
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

internal const val MATCH_SELECT_COLUMNS =
    "id,competition_id,competition_name,utc_date,status,matchday," +
        "home_team_id,home_team_name,home_team_crest," +
        "away_team_id,away_team_name,away_team_crest," +
        "home_score,away_score,home_penalties,away_penalties," +
        "highlight_video_id,backup_highlight_video_id,season," +
        "round_name,display_clock,youtube_region_info,backup_youtube_region_info"

internal const val INTL_CODES_FILTER =
    "in.(UNL,CNL,WCQ_CONMEBOL,WCQ_AFC,WCQ_UEFA,WCQ_CONCACAF,WCQ_CAF,FRI)"

class OracleVmRepositoryImpl(
    private val client: HttpClient,
    private val espnSummaryRepository: EspnSummaryRepository? = null,
) : OracleVmRepository {

    private val databaseUrl = DatabaseConstants.DATABASE_URL
    private val databaseApiKey = DatabaseConstants.DATABASE_ANON_KEY
    private val apiGatewayUrl = DatabaseConstants.API_GATEWAY_URL
    private val matchesCache = InMemorySwrCache<String, List<MatchDto>>(ttlMillis = 60_000L)

    private val _competitions = MutableStateFlow<List<BigLeague>>(emptyList())
    override val competitions: StateFlow<List<BigLeague>> = _competitions.asStateFlow()

    private val _supportedClubs = MutableStateFlow<List<SupportedClub>>(emptyList())
    override val supportedClubs: StateFlow<List<SupportedClub>> = _supportedClubs.asStateFlow()

    override suspend fun getMatches(
        competitionId: String?,
        status: String?,
        excludeStatus: String?,
        startDate: String?,
        endDate: String?,
        hasHighlight: Boolean,
        ascending: Boolean,
        limit: Int,
        offset: Int,
        season: Int?,
        query: String?,
    ): NetworkResult<List<MatchDto>> {
        val cacheKey =
            "$competitionId-$status-$excludeStatus-$season-$hasHighlight-$startDate-$endDate-$ascending-$limit-$offset-$query"
        if (offset == 0 && query.isNullOrBlank()) {
            matchesCache.get(cacheKey)?.let { return NetworkResult.Success(it) }
        }
        return fetchMatchesRemote(
            cacheKey = cacheKey,
            competitionId = competitionId,
            status = status,
            excludeStatus = excludeStatus,
            startDate = startDate,
            endDate = endDate,
            hasHighlight = hasHighlight,
            ascending = ascending,
            limit = limit,
            offset = offset,
            season = season,
            query = query,
        )
    }

    private suspend fun fetchMatchesRemote(
        cacheKey: String,
        competitionId: String?,
        status: String?,
        excludeStatus: String?,
        startDate: String?,
        endDate: String?,
        hasHighlight: Boolean,
        ascending: Boolean,
        limit: Int,
        offset: Int,
        season: Int?,
        query: String?,
    ): NetworkResult<List<MatchDto>> = try {
        val order = if (ascending) "utc_date.asc,id.asc" else "utc_date.desc,id.desc"
        val effectiveLimit = if (limit > 0) limit else 20
        val response = client.get("$databaseUrl/rest/v1/matches") {
            optionalPostgrestAuth(databaseApiKey)
            url {
                parameters.append("select", MATCH_SELECT_COLUMNS)
                parameters.append("order", order)
                parameters.append("limit", effectiveLimit.toString())
                parameters.append("offset", offset.toString())
                season?.let { parameters.append("season", "eq.$it") }
                competitionId?.takeIf { it.isNotBlank() }?.let {
                    val filter = if (it.equals("INTL", ignoreCase = true)) INTL_CODES_FILTER else "ilike.$it"
                    parameters.append("competition_id", filter)
                }
                status?.takeIf { it.isNotBlank() }?.let { parameters.append("status", "eq.$it") }
                excludeStatus?.takeIf { it.isNotBlank() }?.let { parameters.append("status", "neq.$it") }
                startDate?.let { parameters.append("utc_date", "gte.$it") }
                endDate?.let { parameters.append("utc_date", "lte.$it") }
                if (hasHighlight) parameters.append("highlight_video_id", "not.is.null")
                query?.takeIf { it.isNotBlank() }?.let { q ->
                    val clean = q.trim().replace(Regex("[,()\"\\\\*]"), "")
                    if (clean.isNotBlank()) {
                        parameters.append(
                            "or",
                            "(home_team_name.ilike.*$clean*,away_team_name.ilike.*$clean*,competition_name.ilike.*$clean*)",
                        )
                    }
                }
            }
        }
        if (response.status.value == 200) {
            val body: List<MatchDto> = response.body()
            if (offset == 0 && query.isNullOrBlank()) matchesCache.put(cacheKey, body)
            NetworkResult.Success(body)
        } else {
            staleOrError(cacheKey, NetworkResult.Error(response.status.value, "Error fetching matches from Oracle VM"))
        }
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        staleOrError(cacheKey, NetworkResult.Exception(e))
    }

    private fun staleOrError(cacheKey: String, fallback: NetworkResult<List<MatchDto>>): NetworkResult<List<MatchDto>> =
        matchesCache.getStale(cacheKey)?.let { NetworkResult.Success(it) } ?: fallback

    override suspend fun getMatch(id: Long): NetworkResult<MatchDto> =
        fetchSingleMatchWithTactics(client, databaseUrl, databaseApiKey, id, espnSummaryRepository, _competitions.value)

    override suspend fun getHighlightPage(
        competition: String?,
        season: Int,
        cursor: String?,
        query: String,
    ): NetworkResult<CatalogPageDto> = fetchHighlightFeedPage(
        client = client,
        databaseUrl = databaseUrl,
        apiKey = databaseApiKey,
        competition = competition,
        season = season,
        cursor = cursor,
        query = query,
    )

    override suspend fun getStandings(competitionId: String, season: Int?): NetworkResult<List<StandingDto>> =
        fetchStandingsCatalog(client, databaseUrl, databaseApiKey, competitionId, season)

    override suspend fun getLiveMatches(): NetworkResult<List<MatchDto>> =
        fetchLiveMatchesCatalog(client, databaseUrl, databaseApiKey)

    override fun getCompetitionEmblem(competitionId: String?, isDarkTheme: Boolean): String {
        if (competitionId.isNullOrBlank()) return ""
        return _competitions.value.firstOrNull { it.id.equals(competitionId, ignoreCase = true) }
            ?.getEmblemUrl(isDarkTheme)
            .orEmpty()
    }

    override suspend fun refreshCompetitions() {
        fetchCompetitionsCatalog(client, databaseUrl, databaseApiKey)?.let { _competitions.value = it }
    }

    override suspend fun refreshClubs() {
        fetchSupportedClubsCatalog(client, databaseUrl, databaseApiKey)?.let { _supportedClubs.value = it }
    }

    override fun findClubById(id: String): SupportedClub? = _supportedClubs.value.firstOrNull { it.id == id }

    override fun invalidateMatchesCache() = matchesCache.clear()

    override suspend fun reportHighlightIssue(report: HighlightReportDto): NetworkResult<Unit> =
        submitHighlightReport(client, apiGatewayUrl, report)
}
