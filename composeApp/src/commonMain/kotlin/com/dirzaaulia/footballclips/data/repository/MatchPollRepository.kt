package com.dirzaaulia.footballclips.data.repository

import com.dirzaaulia.footballclips.data.cache.InMemorySwrCache
import com.dirzaaulia.footballclips.data.constants.DatabaseConstants
import com.dirzaaulia.footballclips.data.model.remote.MatchPollDto
import com.dirzaaulia.footballclips.data.model.remote.MotmVoteRequestDto
import com.dirzaaulia.footballclips.data.model.remote.PollVoteRequestDto
import io.ktor.client.HttpClient
import io.ktor.client.call.body
import io.ktor.client.request.get
import io.ktor.client.request.header
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.http.ContentType
import io.ktor.http.contentType
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

interface MatchPollRepository {
    suspend fun getMatchPoll(
        matchId: Long,
        deviceId: String = "",
        forceRefresh: Boolean = false,
    ): MatchPollDto

    suspend fun voteMatchOutcome(matchId: Long, choice: String, deviceId: String = ""): MatchPollDto?
    suspend fun voteMatchMotm(
        matchId: Long,
        playerId: String,
        playerName: String,
        deviceId: String = "",
    ): MatchPollDto?
}

class MatchPollRepositoryImpl(
    private val client: HttpClient,
    private val apiBaseUrl: String = DatabaseConstants.API_GATEWAY_URL,
) : MatchPollRepository {

    private val json = Json { ignoreUnknownKeys = true }
    private val cache = InMemorySwrCache<Long, MatchPollDto>(ttlMillis = 30_000L)

    override suspend fun getMatchPoll(
        matchId: Long,
        deviceId: String,
        forceRefresh: Boolean,
    ): MatchPollDto {
        if (!forceRefresh) {
            cache.get(matchId)?.let { return it }
        }
        val url = "${apiBaseUrl.trimEnd('/')}/v1/matches/$matchId/poll"
        return try {
            val raw: String = client.get(url) {
                if (deviceId.isNotBlank()) header("X-Device-Id", deviceId)
            }.body()
            val dto = json.decodeFromString<MatchPollDto>(raw)
            cache.put(matchId, dto)
            dto
        } catch (_: Exception) {
            cache.getStale(matchId) ?: MatchPollDto(matchId = matchId)
        }
    }

    override suspend fun voteMatchOutcome(
        matchId: Long,
        choice: String,
        deviceId: String,
    ): MatchPollDto? {
        val url = "${apiBaseUrl.trimEnd('/')}/v1/matches/$matchId/poll"
        return try {
            val bodyJson = json.encodeToString(PollVoteRequestDto(choice = choice, deviceId = deviceId))
            val raw: String = client.post(url) {
                contentType(ContentType.Application.Json)
                if (deviceId.isNotBlank()) header("X-Device-Id", deviceId)
                setBody(bodyJson)
            }.body()
            val dto = json.decodeFromString<MatchPollDto>(raw)
            cache.put(matchId, dto)
            dto
        } catch (_: Exception) {
            null
        }
    }

    override suspend fun voteMatchMotm(
        matchId: Long,
        playerId: String,
        playerName: String,
        deviceId: String,
    ): MatchPollDto? {
        val url = "${apiBaseUrl.trimEnd('/')}/v1/matches/$matchId/motm"
        return try {
            val bodyJson = json.encodeToString(
                MotmVoteRequestDto(playerId = playerId, playerName = playerName, deviceId = deviceId),
            )
            val raw: String = client.post(url) {
                contentType(ContentType.Application.Json)
                if (deviceId.isNotBlank()) header("X-Device-Id", deviceId)
                setBody(bodyJson)
            }.body()
            val dto = json.decodeFromString<MatchPollDto>(raw)
            cache.put(matchId, dto)
            dto
        } catch (_: Exception) {
            null
        }
    }
}
