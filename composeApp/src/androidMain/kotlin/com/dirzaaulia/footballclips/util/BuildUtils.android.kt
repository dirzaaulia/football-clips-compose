package com.dirzaaulia.footballclips.util

private val allowedDeveloperTracks = setOf("internal")

actual val isDebugBuild: Boolean
    get() = AppBuildConfigHolder.current.isDebug

actual val isDeveloperModeAllowed: Boolean
    get() {
        if (isDebugBuild) return true
        val config = AppBuildConfigHolder.current
        val track = config.releaseTrack.lowercase()
        val versionName = config.versionName.lowercase()
        return track in allowedDeveloperTracks ||
            versionName.contains("-internal") ||
            versionName.contains("-debug")
    }

actual val isProductionBuild: Boolean
    get() {
        if (isDebugBuild || isDeveloperModeAllowed) return false
        val track = AppBuildConfigHolder.current.releaseTrack.lowercase()
        return track == "production" || track == "prod"
    }
