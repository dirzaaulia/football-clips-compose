package com.dirzaaulia.footballclips.data.telemetry

import io.ktor.client.HttpClient
import io.ktor.client.request.delete
import io.ktor.client.request.parameter
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.http.ContentType
import io.ktor.http.contentType
import kotlinx.coroutines.CancellationException
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class ClubFollowRow(
    @SerialName("device_id") val deviceId: String,
    @SerialName("club_id") val clubId: Int,
    val platform: String = "android",
    @SerialName("app_version") val appVersion: String? = null,
)

internal suspend fun syncClubFollows(
    client: HttpClient,
    apiBaseUrl: String,
    deviceId: String,
    appVersion: String,
    clubs: List<Int>,
    removedClubId: Int? = null,
) {
    val endpoint = "${apiBaseUrl.trimEnd('/')}/v1/follows"
    try {
        if (removedClubId != null && removedClubId > 0) {
            client.delete(endpoint) {
                parameter("device_id", deviceId)
                parameter("club_id", removedClubId)
            }
        }
        for (clubId in clubs.distinct().filter { it > 0 }) {
            client.post(endpoint) {
                contentType(ContentType.Application.Json)
                setBody(
                    ClubFollowRow(
                        deviceId = deviceId,
                        clubId = clubId,
                        platform = "android",
                        appVersion = appVersion,
                    ),
                )
            }
        }
    } catch (e: CancellationException) {
        throw e
    } catch (_: Exception) {
    }
}
