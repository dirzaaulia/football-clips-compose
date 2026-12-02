package com.dirzaaulia.footballclips.data.local

import android.content.Context
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import com.dirzaaulia.footballclips.data.analytics.AppAnalytics
import com.dirzaaulia.footballclips.data.auth.AuthSessionStorage
import com.dirzaaulia.footballclips.data.telemetry.DeviceTelemetrySync
import com.google.firebase.messaging.FirebaseMessaging
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch

actual class PreferenceManager(
    private val context: Context,
    private val deviceTelemetrySync: DeviceTelemetrySync? = null,
    private val sessionStorage: AuthSessionStorage? = null,
    private val appAnalytics: AppAnalytics? = null,
) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    private val _inMemoryDarkMode = MutableStateFlow<Boolean?>(null)
    private val _inMemorySpoilerFree = MutableStateFlow<Boolean?>(null)
    private val _inMemorySpoilerConfigured = MutableStateFlow<Boolean?>(null)
    private val _inMemoryFavoriteClubs = MutableStateFlow<Set<String>?>(null)
    private val _inMemorySelectedSeason = MutableStateFlow<Int?>(null)
    private val _inMemoryMerchandiseEnabled = MutableStateFlow<Boolean?>(null)
    private val _inMemoryNotifyLiveGoals = MutableStateFlow<Boolean?>(null)
    private val _inMemoryNotifyKickoffWhistle = MutableStateFlow<Boolean?>(null)
    private val _inMemoryNotifyHighlights = MutableStateFlow<Boolean?>(null)
    private val _inMemoryUnlockedPreviews = MutableStateFlow<Set<String>?>(null)

    init {
        scope.launch {
            try {
                val prefs = context.settingsDataStore.data.first()
                val devId = getOrCreateDeviceId(context)
                appAnalytics?.setDeviceId(devId)
                val clubs = prefs[PreferenceKeys.favoriteClubs] ?: emptySet()
                val isDark = prefs[PreferenceKeys.darkMode] ?: true
                applySystemNightMode(context, isDark)
                syncTelemetry(clubs, if (isDark) "dark" else "light")
            } catch (e: CancellationException) {
                throw e
            } catch (_: Exception) {
            }
        }
    }

    actual val isAdsRemoved: Flow<Boolean> = boolPref(PreferenceKeys.adsRemoved, false)

    actual suspend fun setAdsRemoved(removed: Boolean) =
        writePref { it[PreferenceKeys.adsRemoved] = removed }

    actual val isDarkMode: Flow<Boolean> =
        combine(boolPref(PreferenceKeys.darkMode, true), _inMemoryDarkMode) { d, m -> m ?: d }

    actual suspend fun setDarkMode(isDark: Boolean) {
        _inMemoryDarkMode.value = isDark
        writePref { it[PreferenceKeys.darkMode] = isDark }
        applySystemNightMode(context, isDark)
        val clubs = _inMemoryFavoriteClubs.value
            ?: context.settingsDataStore.data.first()[PreferenceKeys.favoriteClubs]
            ?: emptySet()
        syncTelemetry(clubs, if (isDark) "dark" else "light")
    }

    actual val isDebugPremium: Flow<Boolean> = boolPref(PreferenceKeys.debugPremium, false)

    actual suspend fun setDebugPremium(isPremium: Boolean) =
        writePref { it[PreferenceKeys.debugPremium] = isPremium }

    actual val isForceNonPremium: Flow<Boolean> = boolPref(PreferenceKeys.forceNonPremium, false)

    actual suspend fun setForceNonPremium(isForce: Boolean) =
        writePref { it[PreferenceKeys.forceNonPremium] = isForce }

    actual val isSpoilerFreeMode: Flow<Boolean> =
        combine(boolPref(PreferenceKeys.spoilerFreeMode, false), _inMemorySpoilerFree) { d, m -> m ?: d }

    actual suspend fun setSpoilerFreeMode(enabled: Boolean) {
        _inMemorySpoilerFree.value = enabled
        writePref { it[PreferenceKeys.spoilerFreeMode] = enabled }
    }

    actual val isSpoilerFreeConfigured: Flow<Boolean?> =
        combine(boolPref(PreferenceKeys.spoilerFreeConfigured, false), _inMemorySpoilerConfigured) { d, m ->
            m ?: d
        }

    actual suspend fun setSpoilerFreeConfigured(configured: Boolean, isSpoilerFree: Boolean) {
        _inMemorySpoilerConfigured.value = configured
        _inMemorySpoilerFree.value = isSpoilerFree
        writePref {
            it[PreferenceKeys.spoilerFreeConfigured] = configured
            it[PreferenceKeys.spoilerFreeMode] = isSpoilerFree
        }
    }

    actual val favoriteClubs: Flow<Set<String>> = combine(
        context.settingsDataStore.data.map { it[PreferenceKeys.favoriteClubs] ?: emptySet() },
        _inMemoryFavoriteClubs,
    ) { d, m -> m ?: d }

    actual suspend fun setFavoriteClubs(clubs: Set<String>) {
        val current = _inMemoryFavoriteClubs.value
            ?: context.settingsDataStore.data.first()[PreferenceKeys.favoriteClubs]
            ?: emptySet()
        _inMemoryFavoriteClubs.value = clubs
        writePref { it[PreferenceKeys.favoriteClubs] = clubs }
        val added = clubs - current
        val removed = current - clubs
        if (added.isNotEmpty() || removed.isNotEmpty()) {
            runCatching {
                val fcm = FirebaseMessaging.getInstance()
                added.forEach { fcm.subscribeToTopic("club_$it") }
                removed.forEach { fcm.unsubscribeFromTopic("club_$it") }
            }
            syncTelemetry(clubs, removedClubId = removed.singleOrNull()?.toIntOrNull())
        }
    }

    actual suspend fun toggleFavoriteClub(clubId: String) {
        val current = _inMemoryFavoriteClubs.value
            ?: context.settingsDataStore.data.first()[PreferenceKeys.favoriteClubs]
            ?: emptySet()
        val isAdding = !current.contains(clubId)
        val updated = if (isAdding) current + clubId else current - clubId
        _inMemoryFavoriteClubs.value = updated
        writePref { it[PreferenceKeys.favoriteClubs] = updated }
        runCatching {
            val fcm = FirebaseMessaging.getInstance()
            if (isAdding) fcm.subscribeToTopic("club_$clubId") else fcm.unsubscribeFromTopic("club_$clubId")
        }
        val removedId = if (isAdding) null else clubId.toIntOrNull()
        syncTelemetry(updated, removedClubId = removedId)
    }

    actual val selectedSeason: Flow<Int> = combine(
        context.settingsDataStore.data.map { it[PreferenceKeys.selectedSeason] ?: 2026 },
        _inMemorySelectedSeason,
    ) { d, m -> m ?: d }

    actual suspend fun setSelectedSeason(season: Int) {
        _inMemorySelectedSeason.value = season
        safeWritePref { it[PreferenceKeys.selectedSeason] = season }
    }

    actual val isMerchandiseEnabled: Flow<Boolean> =
        combine(boolPref(PreferenceKeys.merchandiseEnabled, true), _inMemoryMerchandiseEnabled) { d, m ->
            m ?: d
        }

    actual suspend fun setMerchandiseEnabled(enabled: Boolean) {
        _inMemoryMerchandiseEnabled.value = enabled
        safeWritePref { it[PreferenceKeys.merchandiseEnabled] = enabled }
    }

    actual val notifyLiveGoals: Flow<Boolean> =
        combine(boolPref(PreferenceKeys.notifyLiveGoals, true), _inMemoryNotifyLiveGoals) { d, m ->
            m ?: d
        }

    actual suspend fun setNotifyLiveGoals(enabled: Boolean) {
        _inMemoryNotifyLiveGoals.value = enabled
        safeWritePref { it[PreferenceKeys.notifyLiveGoals] = enabled }
    }

    actual val notifyKickoffWhistle: Flow<Boolean> =
        combine(boolPref(PreferenceKeys.notifyKickoffWhistle, true), _inMemoryNotifyKickoffWhistle) { d, m ->
            m ?: d
        }

    actual suspend fun setNotifyKickoffWhistle(enabled: Boolean) {
        _inMemoryNotifyKickoffWhistle.value = enabled
        safeWritePref { it[PreferenceKeys.notifyKickoffWhistle] = enabled }
    }

    actual val notifyHighlights: Flow<Boolean> =
        combine(boolPref(PreferenceKeys.notifyHighlights, true), _inMemoryNotifyHighlights) { d, m ->
            m ?: d
        }

    actual suspend fun setNotifyHighlights(enabled: Boolean) {
        _inMemoryNotifyHighlights.value = enabled
        safeWritePref { it[PreferenceKeys.notifyHighlights] = enabled }
    }

    actual val unlockedProPreviewMatches: Flow<Set<String>> = combine(
        context.settingsDataStore.data.map { it[PreferenceKeys.unlockedProPreviews] ?: emptySet() },
        _inMemoryUnlockedPreviews,
    ) { d, m -> m ?: d }

    actual suspend fun unlockProPreviewForMatch(matchId: Long) {
        val key = matchId.toString()
        val current = _inMemoryUnlockedPreviews.value
            ?: context.settingsDataStore.data.first()[PreferenceKeys.unlockedProPreviews]
            ?: emptySet()
        val updated = current + key
        _inMemoryUnlockedPreviews.value = updated
        safeWritePref { it[PreferenceKeys.unlockedProPreviews] = updated }
    }

    actual suspend fun getStableVoterHash(): String = getStableVoterHashFromStorage(context)

    private fun boolPref(key: Preferences.Key<Boolean>, default: Boolean): Flow<Boolean> =
        context.settingsDataStore.data.map { it[key] ?: default }

    private suspend fun writePref(block: (androidx.datastore.preferences.core.MutablePreferences) -> Unit) {
        context.settingsDataStore.edit { block(it) }
    }

    private suspend fun safeWritePref(block: (androidx.datastore.preferences.core.MutablePreferences) -> Unit) {
        runCatching { context.settingsDataStore.edit { block(it) } }
    }

    private suspend fun syncTelemetry(
        clubs: Set<String>,
        themeMode: String? = null,
        removedClubId: Int? = null,
    ) = dispatchTelemetrySync(
        context = context,
        deviceTelemetrySync = deviceTelemetrySync,
        sessionStorage = sessionStorage,
        appAnalytics = appAnalytics,
        clubs = clubs,
        inMemoryDarkMode = _inMemoryDarkMode.value,
        themeMode = themeMode,
        removedClubId = removedClubId,
    )
}
