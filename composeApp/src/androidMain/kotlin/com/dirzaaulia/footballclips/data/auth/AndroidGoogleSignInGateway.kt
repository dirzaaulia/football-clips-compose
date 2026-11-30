package com.dirzaaulia.footballclips.data.auth

import android.content.Context
import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import com.dirzaaulia.footballclips.data.constants.DatabaseConstants
import com.dirzaaulia.footballclips.util.ActivityHolder
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import kotlinx.coroutines.CancellationException

class AndroidGoogleSignInGateway(
    private val appContext: Context,
) : GoogleSignInGateway {

    override suspend fun signIn(): Result<String> {
        val activity = ActivityHolder.currentActivity
            ?: return Result.failure(IllegalStateException("No active screen for sign-in"))
        val serverClientId = DatabaseConstants.GOOGLE_WEB_CLIENT_ID
        if (serverClientId.isBlank()) {
            return Result.failure(IllegalStateException("Google client ID is not configured"))
        }
        return try {
            val googleIdOption = GetGoogleIdOption.Builder()
                .setFilterByAuthorizedAccounts(false)
                .setServerClientId(serverClientId)
                .setAutoSelectEnabled(false)
                .build()
            val request = GetCredentialRequest.Builder()
                .addCredentialOption(googleIdOption)
                .build()
            val result = CredentialManager.create(activity).getCredential(
                context = activity,
                request = request,
            )
            val custom = result.credential as? CustomCredential
            if (custom?.type != GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
                return Result.failure(IllegalStateException("Unexpected credential type"))
            }
            val token = GoogleIdTokenCredential.createFrom(custom.data).idToken
            if (token.isBlank()) {
                Result.failure(IllegalStateException("Empty Google ID token"))
            } else {
                Result.success(token)
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    override suspend fun signOut() {
        try {
            CredentialManager.create(appContext).clearCredentialState(
                ClearCredentialStateRequest(),
            )
        } catch (e: CancellationException) {
            throw e
        } catch (_: Exception) {
        }
    }
}
