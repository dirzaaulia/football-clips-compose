package com.dirzaaulia.footballclips.data.constants

import com.dirzaaulia.footballclips.util.AppBuildConfigHolder

actual object DatabaseConstants {
    actual val DATABASE_URL: String
        get() = AppBuildConfigHolder.current.databaseUrl.ifBlank {
            "https://edge.fc.dirzaaulia.com"
        }

    actual val DATABASE_ANON_KEY: String = ""

    actual val API_GATEWAY_URL: String
        get() = AppBuildConfigHolder.current.apiGatewayUrl.ifBlank {
            "https://api.fc.dirzaaulia.com"
        }

    actual val GOOGLE_WEB_CLIENT_ID: String
        get() = AppBuildConfigHolder.current.googleWebClientId
}
