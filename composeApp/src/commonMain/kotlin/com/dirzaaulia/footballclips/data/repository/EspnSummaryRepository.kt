package com.dirzaaulia.footballclips.data.repository

import com.dirzaaulia.footballclips.data.cache.InMemorySwrCache
import com.dirzaaulia.footballclips.data.model.remote.FormationsDto
import com.dirzaaulia.footballclips.data.model.remote.espn.EspnSummaryResponseDto
import io.ktor.client.HttpClient
import io.ktor.client.call.body
import io.ktor.client.request.get
import io.ktor.client.request.header
import kotlinx.serialization.json.Json

data class TacticalSummaryResult(
    val formations: FormationsDto? = null,
    val statistics: Map<String, Map<String, String>>? = null,
    val homeColor: String? = null,
    val awayColor: String? = null,
)

interface EspnSummaryRepository {
    suspend fun getTacticalSummary(
        matchId: Long,
        competitionCode: String,
        competitionSlug: String? = null,
    ): TacticalSummaryResult
}

class EspnSummaryRepositoryImpl(
    private val client: HttpClient,
) : EspnSummaryRepository {

    private val json = Json { ignoreUnknownKeys = true }
    private val summaryCache = InMemorySwrCache<Long, TacticalSummaryResult>(
        ttlMillis = 300_000L,
    )

    override suspend fun getTacticalSummary(
        matchId: Long,
        competitionCode: String,
        competitionSlug: String?,
    ): TacticalSummaryResult {
        val cached = summaryCache.get(matchId)
        if (cached != null) return cached

        val slug = competitionSlug?.takeIf { it.isNotBlank() } ?: resolveDefaultSlug(competitionCode)
        val url = "https://site.api.espn.com/apis/site/v2/sports/soccer/$slug/summary?event=$matchId"

        return try {
            val responseText: String = client.get(url) {
                header("User-Agent", "Mozilla/5.0")
            }.body()

            val summaryDto = json.decodeFromString<EspnSummaryResponseDto>(responseText)
            val formations = summaryDto.toFormationsDto()
            val statistics = summaryDto.toStatisticsMap()
            val (hColor, aColor) = summaryDto.getTeamColors()

            val result = TacticalSummaryResult(
                formations = formations,
                statistics = statistics,
                homeColor = hColor,
                awayColor = aColor,
            )
            summaryCache.put(matchId, result)
            result
        } catch (_: Exception) {
            summaryCache.getStale(matchId) ?: TacticalSummaryResult()
        }
    }

    private fun resolveDefaultSlug(code: String): String =
        ESPN_COMPETITION_SLUGS[code.uppercase().trim()] ?: code.lowercase().trim()

    companion object {
        private val ESPN_COMPETITION_SLUGS = mapOf(
            "PL" to "eng.1",
            "PD" to "esp.1",
            "SA" to "ita.1",
            "BL1" to "ger.1",
            "FL1" to "fra.1",
            "CL" to "uefa.champions",
            "EL" to "uefa.europa",
            "ECL" to "uefa.europa.conf",
            "FAC" to "eng.fa",
            "EFL" to "eng.league_cup",
            "CDR" to "esp.copa_del_rey",
            "DFB" to "ger.dfb_pokal",
            "CIT" to "ita.coppa_italia",
            "CI" to "ita.coppa_italia",
            "CDF" to "fra.coupe_de_france",
            "SPL" to "ksa.1",
            "MLS" to "usa.1",
            "DED" to "ned.1",
            "PPL" to "por.1",
            "IDN" to "idn.1",
            "ACL" to "afc.champions",
            "ACL2" to "afc.cup",
            "ENG2" to "eng.2",
            "JPN1" to "jpn.1",
            "TUR1" to "tur.1",
            "MEX1" to "mex.1",
            "BEL1" to "bel.1",
            "BRA" to "bra.1",
            "ARG" to "arg.1",
            "LIB" to "conmebol.libertadores",
            "SUD" to "conmebol.sudamericana",
            "REC" to "conmebol.recopa",
            "UNL" to "uefa.nations",
            "CNL" to "concacaf.nations.league",
            "WCQ_CONMEBOL" to "fifa.worldq.conmebol",
            "WCQ_AFC" to "fifa.worldq.afc",
            "WCQ_UEFA" to "fifa.worldq.uefa",
            "WCQ_CONCACAF" to "fifa.worldq.concacaf",
            "WCQ_CAF" to "fifa.worldq.caf",
            "FRI" to "fifa.friendly",
        )
    }
}
