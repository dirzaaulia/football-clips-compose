package com.dirzaaulia.footballclips.data.telemetry

import com.dirzaaulia.footballclips.data.admob.ConsentController
import com.dirzaaulia.footballclips.data.analytics.AnalyticsEventDto
import com.dirzaaulia.footballclips.data.constants.DatabaseConstants
import com.dirzaaulia.footballclips.util.AppBuildConfigHolder
import com.dirzaaulia.footballclips.util.isProductionBuild
import io.ktor.client.HttpClient
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.http.ContentType
import io.ktor.http.contentType
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive

class DeviceTelemetrySync(
    private val client: HttpClient,
    private val scope: CoroutineScope = CoroutineScope(SupervisorJob() + Dispatchers.Default),
    private val apiBaseUrl: String = DatabaseConstants.API_GATEWAY_URL,
    private val canCollectTelemetry: () -> Boolean = { ConsentController.canRequestAds.value },
) {
    fun syncDevice(
        deviceId: String,
        favoriteClubs: Set<String>,
        themeMode: String = "dark",
        appVersion: String = AppBuildConfigHolder.current.versionName,
        versionCode: Long = AppBuildConfigHolder.current.versionCode,
        deviceName: String? = null,
        userId: String? = null,
        removedClubId: Int? = null,
    ) {
        if (!isProductionBuild) return
        scope.launch {
            if (canCollectTelemetry()) {
                sendAppSessionEvent(deviceId, favoriteClubs.size, themeMode, appVersion, versionCode, deviceName, userId)
            }
            syncClubFollows(
                client = client,
                apiBaseUrl = apiBaseUrl,
                deviceId = deviceId,
                appVersion = appVersion,
                clubs = favoriteClubs.mapNotNull { it.toIntOrNull() },
                removedClubId = removedClubId,
            )
        }
    }

    private suspend fun sendAppSessionEvent(
        deviceId: String,
        favoriteClubsCount: Int,
        themeMode: String,
        appVersion: String,
        versionCode: Long,
        deviceName: String?,
        userId: String?,
    ) {
        try {
            val payload = JsonObject(
                buildMap {
                    put("app_version", JsonPrimitive(appVersion))
                    put("version_code", JsonPrimitive(versionCode))
                    put("theme_mode", JsonPrimitive(themeMode))
                    put("favorite_clubs_count", JsonPrimitive(favoriteClubsCount))
                    deviceName?.let { put("device_name", JsonPrimitive(it)) }
                },
            )
            client.post("${apiBaseUrl.trimEnd('/')}/v1/analytics/events") {
                contentType(ContentType.Application.Json)
                setBody(AnalyticsEventDto("app_session", userId, deviceId, "android", payload))
            }
        } catch (e: CancellationException) {
            throw e
        } catch (_: Exception) {
        }
    }
}
