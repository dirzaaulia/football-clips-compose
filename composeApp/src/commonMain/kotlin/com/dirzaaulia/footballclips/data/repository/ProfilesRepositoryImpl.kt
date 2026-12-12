package com.dirzaaulia.footballclips.data.repository

import com.dirzaaulia.footballclips.data.analytics.AppAnalytics
import com.dirzaaulia.footballclips.data.auth.AuthSessionStorage
import com.dirzaaulia.footballclips.data.auth.GoogleSignInGateway
import com.dirzaaulia.footballclips.data.auth.StoredAuthSession
import com.dirzaaulia.footballclips.data.constants.DatabaseConstants
import com.dirzaaulia.footballclips.data.model.remote.Profile
import io.ktor.client.HttpClient
import io.ktor.client.call.body
import io.ktor.client.request.get
import io.ktor.client.request.header
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.http.ContentType
import io.ktor.http.HttpHeaders
import io.ktor.http.HttpStatusCode
import io.ktor.http.contentType
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
private data class GoogleAuthRequest(
    @SerialName("id_token")
    val idToken: String,
)

@Serializable
private data class GoogleAuthResponse(
    @SerialName("session_token")
    val sessionToken: String,
    @SerialName("profile")
    val profile: Profile,
)

@Serializable
private data class EntitlementStatusResponse(
    @SerialName("user_id")
    val userId: String,
    @SerialName("email")
    val email: String? = null,
    @SerialName("is_premium")
    val isPremium: Boolean = false,
    @SerialName("checked_at")
    val checkedAt: String? = null,
)

class ProfilesRepositoryImpl(
    private val httpClient: HttpClient,
    private val googleSignInGateway: GoogleSignInGateway,
    private val sessionStorage: AuthSessionStorage,
    private val analytics: AppAnalytics? = null,
    private val apiBaseUrl: String = DatabaseConstants.API_GATEWAY_URL,
    ioDispatcher: CoroutineDispatcher = Dispatchers.Default,
    autoRestore: Boolean = true,
) : ProfilesRepository {

    private val scope = CoroutineScope(SupervisorJob() + ioDispatcher)
    private val _profile = MutableStateFlow<Profile?>(null)
    override val profile: Flow<Profile?> = _profile.asStateFlow()

    init {
        if (autoRestore) {
            scope.launch {
                refreshProfile()
            }
        }
    }

    override suspend fun signInWithGoogle() {
        val idToken = googleSignInGateway.signIn().getOrElse { return }
        try {
            val response = httpClient.post("${apiBaseUrl.trimEnd('/')}/v1/auth/google") {
                contentType(ContentType.Application.Json)
                setBody(GoogleAuthRequest(idToken = idToken))
            }
            if (response.status.value in 200..299) {
                val auth = response.body<GoogleAuthResponse>()
                sessionStorage.save(
                    StoredAuthSession(
                        sessionToken = auth.sessionToken,
                        profile = auth.profile,
                    ),
                )
                _profile.value = auth.profile
                analytics?.trackSignIn(auth.profile.id, auth.profile.email)
            }
        } catch (e: CancellationException) {
            throw e
        } catch (_: Exception) {
        }
    }

    override suspend fun refreshProfile() {
        val stored = sessionStorage.load() ?: run {
            _profile.value = null
            return
        }
        _profile.value = stored.profile
        try {
            val response = httpClient.get("${apiBaseUrl.trimEnd('/')}/v1/me/entitlement") {
                header(HttpHeaders.Authorization, "Bearer ${stored.sessionToken}")
            }
            when {
                response.status == HttpStatusCode.Unauthorized -> {
                    sessionStorage.clear()
                    _profile.value = null
                }
                response.status.value in 200..299 -> {
                    val status = response.body<EntitlementStatusResponse>()
                    val updated = stored.profile.copy(
                        email = status.email ?: stored.profile.email,
                        isPremium = status.isPremium,
                    )
                    sessionStorage.save(stored.copy(profile = updated))
                    _profile.value = updated
                }
            }
        } catch (e: CancellationException) {
            throw e
        } catch (_: Exception) {
        }
    }

    override suspend fun updatePremiumStatus(isPremium: Boolean) {
        val current = _profile.value ?: return
        _profile.value = current.copy(isPremium = isPremium)
        val stored = sessionStorage.load()
        if (stored != null) {
            sessionStorage.save(stored.copy(profile = stored.profile.copy(isPremium = isPremium)))
        }
        if (!isPremium) {
            refreshProfile()
        }
    }

    override suspend fun signOut() {
        val previousUserId = _profile.value?.id
        sessionStorage.clear()
        _profile.value = null
        googleSignInGateway.signOut()
        analytics?.trackSignOut(previousUserId)
    }
}
