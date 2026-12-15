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
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.core.animation.doOnEnd
import androidx.core.splashscreen.SplashScreen
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.interpolator.view.animation.FastOutSlowInInterpolator
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import com.dirzaaulia.footballclips.data.admob.ConsentController
import com.dirzaaulia.footballclips.ui.adaptive.App
import com.dirzaaulia.footballclips.update.InAppUpdateManager
import kotlinx.coroutines.launch

private const val SPLASH_ICON_ZOOM = 2.2f
private const val SPLASH_VIEW_LIFT = -60f
private const val SPLASH_EXIT_MS = 600L

class MainActivity : ComponentActivity() {

    private lateinit var inAppUpdateManager: InAppUpdateManager
    private val updateResultLauncher = registerForActivityResult(
        ActivityResultContracts.StartIntentSenderForResult(),
    ) { result ->
        if (::inAppUpdateManager.isInitialized) {
            inAppUpdateManager.onActivityResult(result.resultCode)
        }
    }

    private var deepLinkMatchId by mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        val splashScreen = installSplashScreen()
        super.onCreate(savedInstanceState)

        startInAppUpdateCheck()
        startConsentFlow()

        // Handle Deep Link if activity is created via URL
        deepLinkMatchId = DeepLinkMatchIdParser.parse(intent)

        animateSplashExit(splashScreen)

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
        val matchId = DeepLinkMatchIdParser.parse(intent)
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
        FirebaseConsentApplier.apply(this, granted)
    }

    private fun startInAppUpdateCheck() {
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
    }

    private fun startConsentFlow() {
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
    }

    // Prominent, cinematic zoom-and-fade exit animation for splash screen
    private fun animateSplashExit(splashScreen: SplashScreen) {
        splashScreen.setOnExitAnimationListener { splashScreenView ->
            val iconView = splashScreenView.iconView
            val scaleX = ObjectAnimator.ofFloat(iconView, View.SCALE_X, 1f, SPLASH_ICON_ZOOM)
            val scaleY = ObjectAnimator.ofFloat(iconView, View.SCALE_Y, 1f, SPLASH_ICON_ZOOM)
            val alphaIcon = ObjectAnimator.ofFloat(iconView, View.ALPHA, 1f, 0f)
            val alphaView = ObjectAnimator.ofFloat(splashScreenView.view, View.ALPHA, 1f, 0f)
            val translateY = ObjectAnimator.ofFloat(
                splashScreenView.view,
                View.TRANSLATION_Y,
                0f,
                SPLASH_VIEW_LIFT,
            )
            AnimatorSet().apply {
                playTogether(scaleX, scaleY, alphaIcon, alphaView, translateY)
                duration = SPLASH_EXIT_MS
                interpolator = FastOutSlowInInterpolator()
                doOnEnd { splashScreenView.remove() }
                start()
            }
        }
    }

    private fun showUpdateDownloadedDialog() {
        if (isFinishing || isDestroyed) return
        android.app.AlertDialog.Builder(this)
            .setTitle("Update Downloaded")
            .setMessage("A fresh version of Football Highlights & Clips has been downloaded. Restart the app to apply the latest features and match updates?")
            .setPositiveButton("Restart") { _, _ ->
                inAppUpdateManager.completeFlexibleUpdate()
            }
            .setNegativeButton("Later", null)
            .setCancelable(true)
            .show()
    }
}
