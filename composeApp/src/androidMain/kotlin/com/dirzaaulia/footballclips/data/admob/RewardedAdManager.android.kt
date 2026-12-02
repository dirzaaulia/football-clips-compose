package com.dirzaaulia.footballclips.data.admob

import android.content.Context
import android.util.Log
import com.dirzaaulia.footballclips.data.constants.AdConfiguration
import com.dirzaaulia.footballclips.util.ActivityHolder
import com.dirzaaulia.footballclips.util.AppBuildConfigHolder
import com.dirzaaulia.footballclips.util.isDebugBuild
import com.google.android.libraries.ads.mobile.sdk.common.AdLoadCallback
import com.google.android.libraries.ads.mobile.sdk.common.AdRequest
import com.google.android.libraries.ads.mobile.sdk.common.FullScreenContentError
import com.google.android.libraries.ads.mobile.sdk.common.LoadAdError
import com.google.android.libraries.ads.mobile.sdk.rewarded.RewardedAd
import com.google.android.libraries.ads.mobile.sdk.rewarded.RewardedAdEventCallback
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

private const val TAG_REWARDED = "AdMob_Rewarded"

actual class RewardedAdManager(
    private val context: Context,
) {
    private val _isRewardedReady = MutableStateFlow(false)
    actual val isRewardedReady: StateFlow<Boolean> = _isRewardedReady.asStateFlow()

    actual val isConfigured: Boolean
        get() = resolveUnitId().isNotBlank()

    private var rewardedAd: RewardedAd? = null
    private var isLoading = false

    init {
        ConsentController.registerOnRevokedListener { clear() }
        ConsentController.registerOnGrantedListener { preload() }
    }

    fun clear() {
        rewardedAd = null
        isLoading = false
        _isRewardedReady.value = false
    }

    actual fun preload() {
        if (!ConsentController.canRequestAds.value) {
            clear()
            return
        }
        if (isLoading || rewardedAd != null) return
        val unitId = resolveUnitId().ifBlank { return }
        isLoading = true
        AdMobInitializer.runWhenInitialized(context) {
            RewardedAd.load(
                AdRequest.Builder(unitId).build(),
                object : AdLoadCallback<RewardedAd> {
                    override fun onAdLoaded(ad: RewardedAd) {
                        rewardedAd = ad
                        isLoading = false
                        _isRewardedReady.value = true
                    }

                    override fun onAdFailedToLoad(adError: LoadAdError) {
                        rewardedAd = null
                        isLoading = false
                        _isRewardedReady.value = false
                        Log.w(TAG_REWARDED, "Rewarded preload failed: ${adError.message}")
                    }
                },
            )
        }
    }

    actual fun showRewardedForPreview(
        onRewardEarned: () -> Unit,
        onUnavailable: () -> Unit,
    ) {
        val activity = ActivityHolder.currentActivity
        val ad = rewardedAd
        if (!ConsentController.canRequestAds.value || activity == null || ad == null) {
            preload()
            onUnavailable()
            return
        }
        var earned = false
        ad.adEventCallback = object : RewardedAdEventCallback {
            override fun onAdDismissedFullScreenContent() {
                rewardedAd = null
                _isRewardedReady.value = false
                preload()
                if (earned) onRewardEarned()
            }

            override fun onAdFailedToShowFullScreenContent(fullScreenContentError: FullScreenContentError) {
                rewardedAd = null
                _isRewardedReady.value = false
                preload()
                onUnavailable()
            }
        }
        ad.show(activity) { _ -> earned = true }
    }

    private fun resolveUnitId(): String {
        if (isDebugBuild) return AdConfiguration.TEST_REWARDED_AD_UNIT_ID
        return AppBuildConfigHolder.current.admobRewardedId.trim()
    }
}
