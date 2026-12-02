package com.dirzaaulia.footballclips.data.auth

import android.content.Context
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.first
import kotlinx.serialization.json.Json

private val Context.authSessionDataStore by preferencesDataStore(name = "auth_session")

class AndroidAuthSessionStorage(
    private val context: Context,
) : AuthSessionStorage {

    private val sessionJsonKey = stringPreferencesKey("stored_auth_session_json")
    private val json = Json { ignoreUnknownKeys = true }

    override suspend fun load(): StoredAuthSession? {
        return try {
            val raw = context.authSessionDataStore.data.first()[sessionJsonKey] ?: return null
            if (!raw.startsWith(ENCRYPTED_PREFIX)) {
                clear()
                return null
            }
            val decrypted = AuthSessionCipher.decrypt(raw) ?: return null
            json.decodeFromString(StoredAuthSession.serializer(), decrypted)
        } catch (e: CancellationException) {
            throw e
        } catch (_: Exception) {
            null
        }
    }

    override suspend fun save(session: StoredAuthSession) {
        try {
            val encoded = json.encodeToString(StoredAuthSession.serializer(), session)
            val encrypted = AuthSessionCipher.encrypt(encoded) ?: run {
                clear()
                return
            }
            context.authSessionDataStore.edit { prefs ->
                prefs[sessionJsonKey] = encrypted
            }
        } catch (e: CancellationException) {
            throw e
        } catch (_: Exception) {
        }
    }

    override suspend fun clear() {
        try {
            context.authSessionDataStore.edit { prefs ->
                prefs.remove(sessionJsonKey)
            }
        } catch (e: CancellationException) {
            throw e
        } catch (_: Exception) {
        }
    }
}
