package com.dirzaaulia.footballclips

import android.content.Context
import com.google.firebase.analytics.FirebaseAnalytics
import com.google.firebase.analytics.FirebaseAnalytics.ConsentStatus
import com.google.firebase.analytics.FirebaseAnalytics.ConsentType
import com.google.firebase.crashlytics.FirebaseCrashlytics

internal object FirebaseConsentApplier {

    fun apply(context: Context, granted: Boolean) {
        val status = if (granted) ConsentStatus.GRANTED else ConsentStatus.DENIED
        runCatching {
            val analytics = FirebaseAnalytics.getInstance(context.applicationContext)
            analytics.setConsent(
                mapOf(
                    ConsentType.AD_STORAGE to status,
                    ConsentType.ANALYTICS_STORAGE to status,
                    ConsentType.AD_USER_DATA to status,
                    ConsentType.AD_PERSONALIZATION to status,
                ),
            )
            analytics.setAnalyticsCollectionEnabled(true)
        }
        runCatching {
            FirebaseCrashlytics.getInstance().isCrashlyticsCollectionEnabled = granted
        }
    }
}
