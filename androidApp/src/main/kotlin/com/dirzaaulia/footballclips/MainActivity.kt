package com.dirzaaulia.footballclips

import android.animation.AnimatorSet
import android.animation.ObjectAnimator
import android.content.Intent
import android.os.Bundle
import android.view.View
import androidx.activity.ComponentActivity
import androidx.activity.compose.ReportDrawn
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.core.animation.doOnEnd
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.interpolator.view.animation.FastOutSlowInInterpolator
import androidx.activity.result.IntentSenderRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import com.dirzaaulia.footballclips.data.admob.ConsentController
import com.dirzaaulia.footballclips.ui.adaptive.App
import com.dirzaaulia.footballclips.update.InAppUpdateManager
import com.google.firebase.analytics.FirebaseAnalytics
import com.google.firebase.analytics.FirebaseAnalytics.ConsentStatus
import com.google.firebase.analytics.FirebaseAnalytics.ConsentType
import com.google.firebase.crashlytics.FirebaseCrashlytics
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {

    private lateinit var inAppUpdateManager: InAppUpdateManager
    private val updateResultLauncher = registerForActivityResult(
        ActivityResultContracts.StartIntentSenderForResult()
    ) { result ->
        if (::inAppUpdateManager.isInitialized) {
            inAppUpdateManager.onActivityResult(result.resultCode)
        }
    }

    private var deepLinkMatchId by mutableStateOf<String?>(null)

    private fun extractMatchId(intent: Intent?): String? {
        val uri = intent?.data
        if (uri != null) {
            if (uri.scheme == "https" && uri.host == "fc.dirzaaulia.com" && uri.path?.startsWith("/match") == true) {
                val queryId = uri.getQueryParameter("id")
                if (!queryId.isNullOrBlank()) return queryId
                val segment = uri.lastPathSegment
                if (segment != null && segment != "match") return segment
            }
            if (uri.scheme == "drzfc" && (uri.host == "match" || uri.path?.startsWith("/match") == true)) {
                val queryId = uri.getQueryParameter("id")
                if (!queryId.isNullOrBlank()) return queryId
                val segment = uri.lastPathSegment
                if (segment != null && segment != "match") return segment
            }
        }

        // Support background FCM notifications clicked from Android system tray
        val extraMatchId = intent?.getStringExtra("match_id") ?: intent?.getStringExtra("EXTRA_MATCH_ID")
        if (!extraMatchId.isNullOrBlank()) {
            return extraMatchId
        }

        val extraUrl = intent?.getStringExtra("url")
        if (!extraUrl.isNullOrBlank() && extraUrl.startsWith("/match/")) {
            val id = extraUrl.removePrefix("/match/").substringBefore('?').substringBefore('/')
            if (id.isNotBlank()) return id
        }

        return null
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        val splashScreen = installSplashScreen()
        super.onCreate(savedInstanceState)

        // Initialize Google Play In-App Update Manager
        inAppUpdateManager = InAppUpdateManager(this)
        inAppUpdateManager.checkForAppUpdate(
            updateLauncher = updateResultLauncher,
            onFlexibleDownloadComplete = {
                runOnUiThread {
                    showUpdateDownloadedDialog()
                }
            },
            onMandatoryUpdateCancelled = {
                finishAffinity()
            },
        )

        // Gather GDPR / EEA / UK user consent (Google UMP) before initializing ads
        ConsentController.gatherConsent(this) { canRequestAds ->
            applyFirebaseConsent(canRequestAds)
        }
        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                ConsentController.canRequestAds.collect { canRequestAds ->
                    applyFirebaseConsent(canRequestAds)
                }
            }
        }

        // Handle Deep Link if activity is created via URL
        deepLinkMatchId = extractMatchId(intent)

        // Prominent, cinematic zoom-and-fade exit animation for splash screen
        splashScreen.setOnExitAnimationListener { splashScreenView ->
            val iconView = splashScreenView.iconView

            val scaleX = ObjectAnimator.ofFloat(iconView, View.SCALE_X, 1f, 2.2f)
            val scaleY = ObjectAnimator.ofFloat(iconView, View.SCALE_Y, 1f, 2.2f)
            val alphaIcon = ObjectAnimator.ofFloat(iconView, View.ALPHA, 1f, 0f)
            val alphaView = ObjectAnimator.ofFloat(splashScreenView.view, View.ALPHA, 1f, 0f)
            val translateY = ObjectAnimator.ofFloat(splashScreenView.view, View.TRANSLATION_Y, 0f, -60f)

            AnimatorSet().apply {
                playTogether(scaleX, scaleY, alphaIcon, alphaView, translateY)
                duration = 600L
                interpolator = FastOutSlowInInterpolator()
                doOnEnd { splashScreenView.remove() }
                start()
            }
        }

        enableEdgeToEdge()
        setContent {
            App(
                initialMatchId = deepLinkMatchId,
                onMatchConsumed = { deepLinkMatchId = null },
            )
            ReportDrawn()
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        // Handle Deep Link if activity receives new intent
        val matchId = extractMatchId(intent)
        if (matchId != null) {
            deepLinkMatchId = matchId
        }
    }

    override fun onResume() {
        super.onResume()
        if (::inAppUpdateManager.isInitialized) {
            inAppUpdateManager.onResumeCheck(updateResultLauncher)
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        if (::inAppUpdateManager.isInitialized) {
            inAppUpdateManager.onDestroy()
        }
    }

    private fun applyFirebaseConsent(granted: Boolean) {
        val status = if (granted) ConsentStatus.GRANTED else ConsentStatus.DENIED
        runCatching {
            val analytics = FirebaseAnalytics.getInstance(this)
            analytics.setConsent(
                mapOf(
                    ConsentType.AD_STORAGE to status,
                    ConsentType.ANALYTICS_STORAGE to status,
                    ConsentType.AD_USER_DATA to status,
                    ConsentType.AD_PERSONALIZATION to status,
                ),
            )
            analytics.setAnalyticsCollectionEnabled(granted)
        }
        runCatching {
            FirebaseCrashlytics.getInstance().isCrashlyticsCollectionEnabled = granted
        }
    }

    private fun showUpdateDownloadedDialog() {
        if (isFinishing || isDestroyed) return
        android.app.AlertDialog.Builder(this)
            .setTitle("Update Downloaded")
            .setMessage("A fresh version of Football Clips has been downloaded. Restart the app to apply the latest features and match updates?")
            .setPositiveButton("Restart") { _, _ ->
                inAppUpdateManager.completeFlexibleUpdate()
            }
            .setNegativeButton("Later", null)
            .setCancelable(true)
            .show()
    }
}
