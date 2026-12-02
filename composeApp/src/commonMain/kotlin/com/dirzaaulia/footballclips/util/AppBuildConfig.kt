package com.dirzaaulia.footballclips.util

import kotlin.concurrent.Volatile

data class AppBuildConfig(
    val isDebug: Boolean = false,
    val releaseTrack: String = "",
    val versionName: String = "0.0.0",
    val versionCode: Long = 0L,
    val databaseUrl: String = "https://edge.fc.dirzaaulia.com",
    val apiGatewayUrl: String = "https://api.fc.dirzaaulia.com",
    val googleWebClientId: String = "",
    val revenueCatApiKey: String = "",
    val admobAppId: String = "",
    val admobBannerId: String = "",
    val admobNativeId: String = "",
    val admobInterstitialId: String = "",
    val admobAppOpenId: String = "",
    val admobRewardedId: String = "",
)

object AppBuildConfigHolder {
    @Volatile
    var current: AppBuildConfig = AppBuildConfig()
        private set

    fun initialize(config: AppBuildConfig) {
        current = config
    }
}
