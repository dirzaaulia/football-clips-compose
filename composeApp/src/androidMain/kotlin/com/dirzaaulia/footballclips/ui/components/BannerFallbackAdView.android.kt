package com.dirzaaulia.footballclips.ui.components.ad

import android.content.Context
import android.util.Log
import android.view.Gravity
import android.widget.FrameLayout
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.dirzaaulia.footballclips.data.admob.AdBlockerDetector
import com.dirzaaulia.footballclips.data.admob.AdMobDiagnostics
import com.dirzaaulia.footballclips.data.admob.AdMobInitializer
import com.dirzaaulia.footballclips.data.admob.ConsentController
import com.dirzaaulia.footballclips.data.admob.formatAdError
import com.dirzaaulia.footballclips.data.constants.AdConfiguration
import com.dirzaaulia.footballclips.util.AppBuildConfigHolder
import com.dirzaaulia.footballclips.util.isDebugBuild
import com.google.android.libraries.ads.mobile.sdk.banner.AdSize
import com.google.android.libraries.ads.mobile.sdk.banner.AdView
import com.google.android.libraries.ads.mobile.sdk.banner.BannerAd
import com.google.android.libraries.ads.mobile.sdk.banner.BannerAdRequest
import com.google.android.libraries.ads.mobile.sdk.common.AdLoadCallback
import com.google.android.libraries.ads.mobile.sdk.common.LoadAdError
import org.koin.core.context.GlobalContext

private const val TAG = "AdMob_Banner"

@Composable
internal fun BannerFallbackAdView(
    style: NativeAdStyle,
    onAdLoaded: () -> Unit,
    onAdFailed: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val canRequestAds by ConsentController.canRequestAds.collectAsStateWithLifecycle()
    val bannerUnitId = remember {
        if (isDebugBuild) {
            AdConfiguration.TEST_BANNER_AD_UNIT_ID
        } else {
            AppBuildConfigHolder.current.admobBannerId
        }
    }

    if (!canRequestAds) {
        LaunchedEffect(Unit) { onAdFailed("CONSENT_DENIED") }
        return
    }
    if (bannerUnitId.isBlank()) {
        LaunchedEffect(Unit) { onAdFailed("ADMOB_BANNER_ID not configured") }
        return
    }
    BannerFallbackBox(
        context = context,
        bannerUnitId = bannerUnitId,
        style = style,
        onAdLoaded = onAdLoaded,
        onAdFailed = onAdFailed,
        modifier = modifier,
    )
}

@Composable
private fun BannerFallbackBox(
    context: Context,
    bannerUnitId: String,
    style: NativeAdStyle,
    onAdLoaded: () -> Unit,
    onAdFailed: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    BoxWithConstraints(
        modifier = modifier.fillMaxSize(),
        contentAlignment = Alignment.Center,
    ) {
        val widthDp = maxWidth.value.toInt().coerceAtLeast(320)
        val adSize = remember(style, widthDp) { resolveBannerAdSize(context, style, widthDp) }
        val adView = remember(bannerUnitId, adSize) { AdView(context) }
        DisposableEffect(adView) { onDispose { adView.destroy() } }
        androidx.compose.runtime.key(adView) {
            BannerAdContainerView(adView, bannerUnitId, adSize, style, onAdLoaded, onAdFailed)
        }
    }
}

@Composable
private fun BannerAdContainerView(
    adView: AdView,
    bannerUnitId: String,
    adSize: AdSize,
    style: NativeAdStyle,
    onAdLoaded: () -> Unit,
    onAdFailed: (String) -> Unit,
) {
    AndroidView(
        modifier = Modifier.fillMaxSize(),
        factory = { ctx ->
            FrameLayout(ctx).apply {
                addView(
                    adView,
                    FrameLayout.LayoutParams(
                        FrameLayout.LayoutParams.MATCH_PARENT,
                        FrameLayout.LayoutParams.WRAP_CONTENT,
                        Gravity.CENTER,
                    ),
                )
                loadBannerIntoAdView(
                    context = ctx,
                    adView = adView,
                    adUnitId = bannerUnitId,
                    adSize = adSize,
                    placement = style.name.lowercase(),
                    onAdLoaded = onAdLoaded,
                    onAdFailed = onAdFailed,
                )
            }
        },
    )
}

@Suppress("DEPRECATION")
private fun resolveBannerAdSize(
    context: Context,
    style: NativeAdStyle,
    widthDp: Int,
): AdSize {
    return if (style == NativeAdStyle.SHORTS) {
        AdSize.MEDIUM_RECTANGLE
    } else {
        AdSize.getCurrentOrientationAnchoredAdaptiveBannerAdSize(context, widthDp)
    }
}

private fun loadBannerIntoAdView(
    context: Context,
    adView: AdView,
    adUnitId: String,
    adSize: AdSize,
    placement: String,
    onAdLoaded: () -> Unit,
    onAdFailed: (String) -> Unit,
) {
    if (!ConsentController.canRequestAds.value) {
        onAdFailed("CONSENT_DENIED")
        return
    }
    val detector = GlobalContext.getOrNull()?.runCatching { get<AdBlockerDetector>() }?.getOrNull()
    AdMobInitializer.runWhenInitialized(context) {
        val request = BannerAdRequest.Builder(adUnitId, adSize).build()
        val sizeLabel = if (adSize == AdSize.MEDIUM_RECTANGLE) "300x250" else "adaptive"
        Log.d(TAG, "FALLBACK BANNER REQUEST ($sizeLabel) for $placement: $adUnitId")
        adView.loadAd(request, bannerCallback(adUnitId, placement, sizeLabel, detector, onAdLoaded, onAdFailed))
    }
}

private fun bannerCallback(
    adUnitId: String,
    placement: String,
    sizeLabel: String,
    detector: AdBlockerDetector?,
    onAdLoaded: () -> Unit,
    onAdFailed: (String) -> Unit,
) = object : AdLoadCallback<BannerAd> {
    override fun onAdLoaded(ad: BannerAd) {
        Log.d(TAG, "FALLBACK BANNER LOADED ($sizeLabel) for $placement")
        detector?.recordAdLoaded()
        AdMobDiagnostics.recordBannerFallback(placement, sizeLabel)
        onAdLoaded()
    }

    override fun onAdFailedToLoad(adError: LoadAdError) {
        // We destroyed the view ourselves (scrolled away or resized): not a failed fill.
        if (adError.code == LoadAdError.ErrorCode.CANCELLED) return
        Log.e(TAG, formatAdError(adError, "BANNER FALLBACK ($placement)"))
        if (adError.code == LoadAdError.ErrorCode.NETWORK_ERROR) detector?.recordAdNetworkFailure()
        AdMobDiagnostics.recordAdLoadFailure("banner_fallback", placement, adUnitId, adError.code, adError.message)
        onAdFailed(adError.message)
    }
}
