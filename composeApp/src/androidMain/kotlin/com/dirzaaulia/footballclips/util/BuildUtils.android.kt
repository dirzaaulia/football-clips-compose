package com.dirzaaulia.footballclips.util

import android.content.Context

actual val isDebugBuild: Boolean
    get() = getBuildConfigBoolean("DEBUG") {
        val context = ActivityHolder.currentActivity?.applicationContext
        if (context != null) {
            (context.applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0
        } else false
    }

actual val isDeveloperModeAllowed: Boolean
    get() {
        if (isDebugBuild) return true
        val track = getBuildConfigString("RELEASE_TRACK").lowercase()
        if (track == "internal") return true
        val versionName = getBuildConfigString("VERSION_NAME").lowercase()
        if (versionName.contains("-internal")) return true
        val context = ActivityHolder.currentActivity?.applicationContext
        if (context != null) {
            val pkgVersion = try {
                @Suppress("DEPRECATION")
                context.packageManager.getPackageInfo(context.packageName, 0).versionName?.lowercase() ?: ""
            } catch (_: Throwable) {
                ""
            }
            if (pkgVersion.contains("-internal")) return true
        }
        return false
    }

actual val isProductionBuild: Boolean
    get() {
        if (isDebugBuild || isDeveloperModeAllowed) return false
        val track = getBuildConfigString("RELEASE_TRACK").lowercase()
        if (track.isNotBlank() && track != "production" && track != "prod") return false
        val versionName = getBuildConfigString("VERSION_NAME").lowercase()
        return !versionName.contains("-internal") &&
            !versionName.contains("-beta") &&
            !versionName.contains("-alpha")
    }

fun getBuildConfigString(fieldName: String, defaultValue: String = ""): String {
    return try {
        val clazz = Class.forName("com.dirzaaulia.footballclips.BuildConfig")
        val field = clazz.getField(fieldName)
        (field.get(null) as? String)?.takeIf { it.isNotBlank() } ?: defaultValue
    } catch (_: Throwable) {
        defaultValue
    }
}

fun getBuildConfigLong(fieldName: String, defaultValue: Long = 0L): Long {
    return try {
        val clazz = Class.forName("com.dirzaaulia.footballclips.BuildConfig")
        val field = clazz.getField(fieldName)
        val value = field.get(null)
        if (value is Number) value.toLong() else defaultValue
    } catch (_: Throwable) {
        defaultValue
    }
}

fun getBuildConfigBoolean(fieldName: String, fallback: () -> Boolean = { false }): Boolean {
    return try {
        val clazz = Class.forName("com.dirzaaulia.footballclips.BuildConfig")
        val field = clazz.getField(fieldName)
        field.getBoolean(null)
    } catch (_: Throwable) {
        fallback()
    }
}
