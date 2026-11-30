package com.dirzaaulia.footballclips.data.auth

import com.dirzaaulia.footballclips.data.model.remote.Profile
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class StoredAuthSession(
    @SerialName("session_token")
    val sessionToken: String,
    @SerialName("profile")
    val profile: Profile,
)

interface GoogleSignInGateway {
    suspend fun signIn(): Result<String>

    suspend fun signOut()
}

interface AuthSessionStorage {
    suspend fun load(): StoredAuthSession?

    suspend fun save(session: StoredAuthSession)

    suspend fun clear()
}
