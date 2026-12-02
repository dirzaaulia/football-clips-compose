package com.dirzaaulia.footballclips.data.local

import android.content.Context
import android.os.Build
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.core.stringSetPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.dirzaaulia.footballclips.data.analytics.AppAnalytics
import com.dirzaaulia.footballclips.data.auth.AuthSessionStorage
import com.dirzaaulia.footballclips.data.telemetry.DeviceTelemetrySync
import com.dirzaaulia.footballclips.util.AppBuildConfigHolder
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.first
import java.util.UUID

internal val Context.settingsDataStore by preferencesDataStore(name = "settings")

internal object PreferenceKeys {
    val adsRemoved = booleanPreferencesKey("is_ads_removed")
    val darkMode = booleanPreferencesKey("is_dark_mode")
    val debugPremium = booleanPreferencesKey("is_debug_premium")
    val forceNonPremium = booleanPreferencesKey("is_force_non_premium")
    val spoilerFreeMode = booleanPreferencesKey("is_spoiler_free_mode")
    val spoilerFreeConfigured = booleanPreferencesKey("is_spoiler_free_configured")
    val favoriteClubs = stringSetPreferencesKey("favorite_clubs")
    val deviceId = stringPreferencesKey("telemetry_device_id")
    val anonUserId = stringPreferencesKey("telemetry_anon_user_id")
    val selectedSeason = intPreferencesKey("selected_season")
    val merchandiseEnabled = booleanPreferencesKey("is_merchandise_enabled")
    val notifyLiveGoals = booleanPreferencesKey("notify_live_goals")
    val notifyKickoffWhistle = booleanPreferencesKey("notify_kickoff_whistle")
    val notifyHighlights = booleanPreferencesKey("notify_highlights")
    val unlockedProPreviews = stringSetPreferencesKey("unlocked_pro_preview_matches")
}

internal suspend fun getOrCreateDeviceId(context: Context): String {
    val prefs = context.settingsDataStore.data.first()
    val existing = prefs[PreferenceKeys.deviceId]
    if (!existing.isNullOrBlank()) return existing
    val created = UUID.randomUUID().toString()
    context.settingsDataStore.edit { it[PreferenceKeys.deviceId] = created }
    return created
}

internal suspend fun dispatchTelemetrySync(
    context: Context,
    deviceTelemetrySync: DeviceTelemetrySync?,
    sessionStorage: AuthSessionStorage?,
    appAnalytics: AppAnalytics?,
    clubs: Set<String>,
    inMemoryDarkMode: Boolean?,
    themeMode: String? = null,
    removedClubId: Int? = null,
) {
    try {
        val prefs = context.settingsDataStore.data.first()
        val devId = getOrCreateDeviceId(context)
        appAnalytics?.setDeviceId(devId)
        val userId = sessionStorage?.load()?.profile?.id ?: run {
            var anonId = prefs[PreferenceKeys.anonUserId]
            if (anonId.isNullOrBlank()) {
                anonId = "anon_${UUID.randomUUID()}"
                context.settingsDataStore.edit { it[PreferenceKeys.anonUserId] = anonId }
            }
            anonId
        }
        val cfg = AppBuildConfigHolder.current
        val currentTheme = themeMode
            ?: if (inMemoryDarkMode ?: (prefs[PreferenceKeys.darkMode] != false)) "dark" else "light"
        deviceTelemetrySync?.syncDevice(
            deviceId = devId,
            favoriteClubs = clubs,
            themeMode = currentTheme,
            appVersion = cfg.versionName,
            versionCode = cfg.versionCode,
            deviceName = "${Build.MANUFACTURER} ${Build.MODEL}",
            userId = userId,
            removedClubId = removedClubId,
        )
    } catch (e: CancellationException) {
        throw e
    } catch (_: Exception) {
    }
}

internal suspend fun getStableVoterHashFromStorage(context: Context): String {
    val rawId = runCatching { getOrCreateDeviceId(context) }.getOrNull().orEmpty()
    if (rawId.isBlank()) return ""
    val digest = java.security.MessageDigest.getInstance("SHA-256")
        .digest("fc_poll_$rawId".toByteArray(Charsets.UTF_8))
    return digest.take(16).joinToString("") { "%02x".format(it) }
}
