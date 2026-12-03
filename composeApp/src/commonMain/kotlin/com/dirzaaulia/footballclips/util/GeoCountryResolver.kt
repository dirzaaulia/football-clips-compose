package com.dirzaaulia.footballclips.util

import com.dirzaaulia.footballclips.data.constants.DatabaseConstants
import io.ktor.client.HttpClient
import io.ktor.client.call.body
import io.ktor.client.request.get
import kotlinx.serialization.Serializable
import kotlin.concurrent.Volatile

object GeoCountryCache {
    @Volatile
    var ipCountryCode: String? = null
}

@Serializable
private data class GeoResponseDto(
    val country: String? = null,
)

class GeoCountryResolver(
    private val client: HttpClient,
    private val apiBaseUrl: String = DatabaseConstants.API_GATEWAY_URL,
) {
    suspend fun refreshIfNeeded(): String? {
        GeoCountryCache.ipCountryCode?.let { return it }
        return runCatching {
            val res = client.get("${apiBaseUrl.trimEnd('/')}/v1/geo").body<GeoResponseDto>()
            val code = res.country?.trim()?.uppercase()
            if (code != null && code.length == 2 && code.all { it in 'A'..'Z' }) {
                GeoCountryCache.ipCountryCode = code
                code
            } else {
                null
            }
        }.getOrNull()
    }
}
