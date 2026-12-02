package com.dirzaaulia.footballclips.data.admob

import android.app.Activity
import android.content.Context
import android.util.Log
import com.dirzaaulia.footballclips.data.analytics.AppAnalytics
import com.dirzaaulia.footballclips.util.ActivityHolder
import com.dirzaaulia.footballclips.data.constants.AdConfiguration
import com.dirzaaulia.footballclips.util.AppBuildConfigHolder
import com.dirzaaulia.footballclips.util.isDebugBuild
import com.google.android.libraries.ads.mobile.sdk.MobileAds
import com.google.android.libraries.ads.mobile.sdk.common.AdLoadCallback
import com.google.android.libraries.ads.mobile.sdk.common.AdRequest
import com.google.android.libraries.ads.mobile.sdk.common.FullScreenContentError
import com.google.android.libraries.ads.mobile.sdk.common.LoadAdError
import com.google.android.libraries.ads.mobile.sdk.interstitial.InterstitialAd
import com.google.android.libraries.ads.mobile.sdk.interstitial.InterstitialAdEventCallback
import java.util.concurrent.TimeUnit

private const val TAG_INTERSTITIAL = "AdMob_Interstitial"

actual class AdMobManager(
    private val context: Context,
    analytics: AppAnalytics? = null,
) {

    private var interstitialAd: InterstitialAd? = null
    private var lastInterstitialTime: Long = 0
    private var interstitialCooldownUntilMs: Long = 0
    private val interstitialCooldown = TimeUnit.MINUTES.toMillis(3)
    private val interstitialRetryCooldown = TimeUnit.SECONDS.toMillis(60)
    private val appOpenAdManager = AppOpenAdManager(context)

    init {
        AdMobDiagnostics.attachAnalytics(analytics)
        ConsentController.registerOnRevokedListener { clearCachedAds() }
        ConsentController.registerOnGrantedListener { warmUpAdsIfConsented() }
        warmUpAdsIfConsented()
    }

    private fun warmUpAdsIfConsented() {
        if (!ConsentController.canRequestAds.value) return
        AdMobInitializer.initialize(context) {
            loadInterstitial()
            preloadNativeAd()
            appOpenAdManager.preload()
        }
    }

    private fun clearCachedAds() {
        interstitialAd = null
        interstitialCooldownUntilMs = 0L
        NativeAdCache.clearAll()
        appOpenAdManager.clear()
    }

    private fun loadInterstitial() {
        if (!ConsentController.canRequestAds.value) {
            clearCachedAds()
            return
        }
        if (System.currentTimeMillis() < interstitialCooldownUntilMs) return
        AdMobInitializer.runWhenInitialized(context) {
            val interstitialId = if (isDebugBuild) {
                AdConfiguration.TEST_INTERSTITIAL_AD_UNIT_ID
            } else {
                AppBuildConfigHolder.current.admobInterstitialId
            }
            if (interstitialId.isBlank()) return@runWhenInitialized
            Log.d(TAG_INTERSTITIAL, "LOADING INTERSTITIAL AD (Unit ID: $interstitialId)")
            val adRequest = AdRequest.Builder(interstitialId).build()
            InterstitialAd.load(
                adRequest,
                object : AdLoadCallback<InterstitialAd> {
                    override fun onAdLoaded(ad: InterstitialAd) {
                        interstitialAd = ad
                        interstitialCooldownUntilMs = 0L
                        AdMobDiagnostics.recordInterstitialState("Ready")
                        Log.d(TAG_INTERSTITIAL, "INTERSTITIAL LOADED SUCCESSFULLY")
                    }

                    override fun onAdFailedToLoad(adError: LoadAdError) {
                        interstitialAd = null
                        interstitialCooldownUntilMs = System.currentTimeMillis() + interstitialRetryCooldown
                        AdMobDiagnostics.recordAdLoadFailure("interstitial", "highlight_open", interstitialId, adError.code, adError.message)
                        Log.e(TAG_INTERSTITIAL, formatAdError(adError, "INTERSTITIAL"))
                    }
                },
            )
        }
    }

    private fun preloadNativeAd() {
        if (!ConsentController.canRequestAds.value) return
        val nativeAdUnitId = if (isDebugBuild) {
            AdConfiguration.TEST_NATIVE_AD_UNIT_ID
        } else {
            AppBuildConfigHolder.current.admobNativeId
        }
        if (nativeAdUnitId.isBlank()) return
        NativeAdCache.preloadAd(context.applicationContext, nativeAdUnitId)
    }

    actual fun showInterstitial(onAdDismissed: () -> Unit) {
        val activity = ActivityHolder.currentActivity
        if (activity != null) {
            showInterstitial(activity, onAdDismissed)
        } else {
            Log.w(TAG_INTERSTITIAL, "SHOW CANCELLED: No current Activity available")
            onAdDismissed()
        }
    }

    fun showInterstitial(activity: Activity, onAdDismissed: () -> Unit) {
        if (!ConsentController.canRequestAds.value) {
            clearCachedAds()
            onAdDismissed()
            return
        }
        val currentTime = System.currentTimeMillis()
        val cooldownPassed = currentTime - lastInterstitialTime >= interstitialCooldown
        val canShowAd = interstitialAd != null && cooldownPassed

        Log.d(TAG_INTERSTITIAL, "SHOW REQUEST: Ad Available = ${interstitialAd != null}, Cooldown Passed = $cooldownPassed (${(currentTime - lastInterstitialTime) / 1000}s / ${interstitialCooldown / 1000}s)")

        if (canShowAd) {
            interstitialAd?.let { attachInterstitialCallbacks(it, onAdDismissed) }
            interstitialAd?.show(activity)
            AdMobDiagnostics.recordInterstitialState("Shown", shown = true)
        } else {
            if (interstitialAd == null) {
                Log.d(TAG_INTERSTITIAL, "INTERSTITIAL NOT READY: Fetching new ad for next time")
                loadInterstitial()
            } else if (!cooldownPassed) {
                Log.d(TAG_INTERSTITIAL, "COOLDOWN ACTIVE: Skipping ad display until cooldown expires")
            }
            onAdDismissed()
        }
    }

    private fun attachInterstitialCallbacks(
        ad: InterstitialAd,
        onAdDismissed: () -> Unit,
    ) {
        ad.adEventCallback = object : InterstitialAdEventCallback {
            override fun onAdDismissedFullScreenContent() {
                Log.d(TAG_INTERSTITIAL, "INTERSTITIAL DISMISSED")
                interstitialAd = null
                lastInterstitialTime = System.currentTimeMillis()
                loadInterstitial()
                onAdDismissed()
            }

            override fun onAdFailedToShowFullScreenContent(fullScreenContentError: FullScreenContentError) {
                Log.e(TAG_INTERSTITIAL, "INTERSTITIAL SHOW FAILED: ${fullScreenContentError.message} (Code: ${fullScreenContentError.code})")
                interstitialAd = null
                loadInterstitial()
                onAdDismissed()
            }
        }
    }

    fun showAppOpenIfAvailable(activity: Activity, onDone: () -> Unit = {}) {
        if (!ConsentController.canRequestAds.value) {
            clearCachedAds()
            onDone()
            return
        }
        appOpenAdManager.showIfAvailable(activity, onDone)
    }

    actual fun openAdInspector() {
        AdMobInitializer.runWhenInitialized(context) {
            try {
                Log.d(TAG_INTERSTITIAL, "OPENING AD INSPECTOR")
                MobileAds.openAdInspector { adInspectorError ->
                    if (adInspectorError != null) {
                        Log.e(TAG_INTERSTITIAL, "AD INSPECTOR ERROR: ${adInspectorError.message} (Code: ${adInspectorError.code})")
                    } else {
                        Log.d(TAG_INTERSTITIAL, "AD INSPECTOR CLOSED")
                    }
                }
            } catch (t: Throwable) {
                Log.e(TAG_INTERSTITIAL, "AD INSPECTOR EXCEPTION: ${t.message}", t)
            }
        }
    }
}
