package com.dirzaaulia.footballclips.data.telemetry

import com.dirzaaulia.footballclips.data.constants.DatabaseConstants
import com.dirzaaulia.footballclips.util.isProductionBuild
import io.ktor.client.HttpClient
import io.ktor.client.call.body
import io.ktor.client.request.get
import io.ktor.client.request.header
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.http.ContentType
import io.ktor.http.contentType
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class AppSessionPayload(
    @SerialName("device_id") val deviceId: String,
    @SerialName("app_version") val appVersion: String,
    @SerialName("version_code") val versionCode: Long,
    val platform: String = "android",
    @SerialName("device_name") val deviceName: String? = null,
    val country: String? = null,
    @SerialName("ip_address") val ipAddress: String? = null,
    @SerialName("theme_mode") val themeMode: String = "dark",
)

@Serializable
private data class ClientGeoInfo(
    val ip: String? = null,
    val country: String? = null,
)

class DeviceTelemetrySync(
    private val client: HttpClient,
    private val scope: CoroutineScope = CoroutineScope(Dispatchers.Default),
) {
    private val followsEndpoint = "${DatabaseConstants.DATABASE_URL}/rest/v1/device_club_follows"
    private val sessionEndpoint = "${DatabaseConstants.DATABASE_URL}/rest/v1/app_sessions"

    fun syncDevice(
        deviceId: String,
        userId: String,
        clubs: List<Int>,
        deviceName: String = "Android Device",
        appVersion: String = "3.0.1",
        versionCode: Long = 0L,
        themeMode: String = "dark",
    ) {
        if (!isProductionBuild) return
        scope.launch {
            // 1. Fetch lightweight IP/Country location non-blocking
            var detectedCountry: String? = null
            var detectedIp: String? = null
            try {
                val geo: ClientGeoInfo = client.get("https://api.country.is/").body()
                detectedCountry = geo.country
                detectedIp = geo.ip
            } catch (_: Exception) {
            }

            // 2. Mirror followed clubs to PostgreSQL (device_club_follows)
            try {
                syncClubFollows(client, followsEndpoint, deviceId, clubs, appVersion)
            } catch (_: Exception) {
            }

            // 3. Record active app version session with device name and country to PostgreSQL
            try {
                client.post(sessionEndpoint) {
                    contentType(ContentType.Application.Json)
                    header("Prefer", "resolution=merge-duplicates")
                    setBody(
                        AppSessionPayload(
                            deviceId = deviceId,
                            appVersion = appVersion,
                            versionCode = versionCode,
                            platform = "android",
                            deviceName = deviceName,
                            country = detectedCountry,
                            ipAddress = detectedIp,
                            themeMode = themeMode,
                        ),
                    )
                }
            } catch (_: Exception) {
            }
        }
    }
}
