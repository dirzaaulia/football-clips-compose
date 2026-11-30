package com.dirzaaulia.footballclips.data.telemetry

import io.ktor.client.HttpClient
import io.ktor.client.request.delete
import io.ktor.client.request.header
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.http.ContentType
import io.ktor.http.contentType
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class ClubFollowRow(
    @SerialName("device_id") val deviceId: String,
    @SerialName("club_id") val clubId: Int,
    val platform: String = "android",
    @SerialName("app_version") val appVersion: String? = null,
)

/**
 * Mirrors this device's followed clubs into `device_club_follows` (PostgreSQL via PostgREST).
 * Unfollowed clubs are removed first, then the current set is upserted.
 */
internal suspend fun syncClubFollows(
    client: HttpClient,
    endpoint: String,
    deviceId: String,
    clubs: List<Int>,
    appVersion: String,
) {
    val keep = clubs.distinct()
    val staleFilter = if (keep.isEmpty()) "" else "&club_id=not.in.(${keep.joinToString(",")})"
    client.delete("$endpoint?device_id=eq.$deviceId$staleFilter")
    if (keep.isEmpty()) return
    client.post(endpoint) {
        contentType(ContentType.Application.Json)
        header("Prefer", "resolution=merge-duplicates")
        setBody(keep.map { ClubFollowRow(deviceId, it, appVersion = appVersion) })
    }
}
