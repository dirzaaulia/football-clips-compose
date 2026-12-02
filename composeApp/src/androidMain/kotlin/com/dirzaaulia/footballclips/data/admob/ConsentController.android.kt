package com.dirzaaulia.footballclips.data.admob

import android.app.Activity
import android.content.Context
import android.util.Log
import com.dirzaaulia.footballclips.util.ActivityHolder
import com.google.android.ump.ConsentInformation
import com.google.android.ump.ConsentRequestParameters
import com.google.android.ump.UserMessagingPlatform
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import java.util.concurrent.CopyOnWriteArraySet
import java.util.concurrent.atomic.AtomicBoolean

private const val TAG_CONSENT = "UMP_Consent"

actual object ConsentController {

    private val _canRequestAds = MutableStateFlow(false)
    actual val canRequestAds: StateFlow<Boolean> = _canRequestAds.asStateFlow()

    private val _isPrivacyOptionsRequired = MutableStateFlow(false)
    actual val isPrivacyOptionsRequired: StateFlow<Boolean> = _isPrivacyOptionsRequired.asStateFlow()

    private val isGathering = AtomicBoolean(false)
    private val revokedListeners = CopyOnWriteArraySet<() -> Unit>()
    private val grantedListeners = CopyOnWriteArraySet<() -> Unit>()

    actual fun registerOnRevokedListener(listener: () -> Unit) {
        revokedListeners.add(listener)
    }

    actual fun unregisterOnRevokedListener(listener: () -> Unit) {
        revokedListeners.remove(listener)
    }

    internal fun registerOnGrantedListener(listener: () -> Unit) {
        grantedListeners.add(listener)
    }

    fun syncFromCache(context: Context): Boolean {
        val allowed = runCatching {
            val info = UserMessagingPlatform.getConsentInformation(context)
            updatePrivacyRequirement(info)
            info.canRequestAds()
        }.getOrDefault(false)
        updateCanRequestAds(allowed)
        return allowed
    }

    fun gatherConsent(
        activity: Activity,
        onComplete: (Boolean) -> Unit = {},
    ) {
        if (!isGathering.compareAndSet(false, true)) {
            val currentAllowed = syncFromCache(activity)
            onComplete(currentAllowed)
            return
        }
        val params = ConsentRequestParameters.Builder()
            .setTagForUnderAgeOfConsent(false)
            .build()
        val consentInfo = runCatching {
            UserMessagingPlatform.getConsentInformation(activity)
        }.getOrElse { err ->
            Log.w(TAG_CONSENT, "ConsentInformation unavailable: ${err.message}")
            isGathering.set(false)
            updateCanRequestAds(false)
            onComplete(false)
            return
        }
        refreshStates(consentInfo)

        consentInfo.requestConsentInfoUpdate(
            activity,
            params,
            {
                UserMessagingPlatform.loadAndShowConsentFormIfRequired(activity) { formError ->
                    if (formError != null) {
                        Log.w(TAG_CONSENT, "Consent form notice (${formError.errorCode}): ${formError.message}")
                    }
                    isGathering.set(false)
                    val allowed = refreshStates(consentInfo)
                    if (allowed) {
                        AdMobInitializer.initialize(activity)
                    }
                    onComplete(allowed)
                }
            },
            { requestError ->
                Log.w(TAG_CONSENT, "Consent info update failed (${requestError.errorCode}): ${requestError.message}")
                isGathering.set(false)
                val allowed = refreshStates(consentInfo)
                if (allowed) {
                    AdMobInitializer.initialize(activity)
                }
                onComplete(allowed)
            },
        )
    }

    actual fun showPrivacyOptionsForm(onDismissed: () -> Unit) {
        val activity = ActivityHolder.currentActivity
        if (activity == null) {
            onDismissed()
            return
        }
        UserMessagingPlatform.showPrivacyOptionsForm(activity) { formError ->
            if (formError != null) {
                Log.w(TAG_CONSENT, "Privacy options error (${formError.errorCode}): ${formError.message}")
            }
            val info = runCatching { UserMessagingPlatform.getConsentInformation(activity) }.getOrNull()
            if (info != null) {
                val allowed = refreshStates(info)
                if (allowed) {
                    AdMobInitializer.initialize(activity)
                }
            }
            onDismissed()
        }
    }

    private fun refreshStates(info: ConsentInformation): Boolean {
        updatePrivacyRequirement(info)
        val allowed = info.canRequestAds()
        updateCanRequestAds(allowed)
        return allowed
    }

    private fun updateCanRequestAds(allowed: Boolean) {
        val previous = _canRequestAds.value
        _canRequestAds.value = allowed
        if (previous && !allowed) {
            revokedListeners.forEach { listener -> runCatching { listener() } }
        } else if (!previous && allowed) {
            grantedListeners.forEach { listener -> runCatching { listener() } }
        }
    }

    private fun updatePrivacyRequirement(info: ConsentInformation) {
        _isPrivacyOptionsRequired.value =
            info.privacyOptionsRequirementStatus == ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED
    }
}
