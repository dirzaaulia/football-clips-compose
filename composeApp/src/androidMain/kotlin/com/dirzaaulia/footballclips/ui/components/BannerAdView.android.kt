package com.dirzaaulia.footballclips.ui.components.ad

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.dirzaaulia.footballclips.data.admob.AdBlockerDetector
import com.dirzaaulia.footballclips.data.admob.ConsentController
import com.dirzaaulia.footballclips.data.admob.NativeAdCache
import com.dirzaaulia.footballclips.data.admob.NativeAdSlotStore
import com.dirzaaulia.footballclips.data.constants.AdConfiguration
import com.dirzaaulia.footballclips.ui.home.findActivity
import com.dirzaaulia.footballclips.util.ActivityHolder
import com.dirzaaulia.footballclips.util.AppBuildConfigHolder
import com.dirzaaulia.footballclips.util.isDebugBuild
import com.google.android.libraries.ads.mobile.sdk.nativead.NativeAd
import com.google.android.libraries.ads.mobile.sdk.nativead.NativeAdView
import kotlinx.coroutines.flow.MutableStateFlow
import org.koin.core.context.GlobalContext
import java.util.UUID

@Composable
actual fun BannerAdView(
    onAdLoaded: () -> Unit,
    onAdFailed: (String) -> Unit,
    modifier: Modifier,
    style: NativeAdStyle,
) {
    val context = LocalContext.current
    val activity = context.findActivity() ?: ActivityHolder.currentActivity
    val canRequestAds by ConsentController.canRequestAds.collectAsStateWithLifecycle()
    val detector = remember { GlobalContext.getOrNull()?.runCatching { get<AdBlockerDetector>() }?.getOrNull() }
    val adBlocked by (detector?.isAdBlocked ?: remember { MutableStateFlow(false) })
        .collectAsStateWithLifecycle()
    val slot = rememberAdSlot()
    var useBannerFallback by remember { mutableStateOf(false) }
    var useFirstPartyFallback by remember { mutableStateOf(false) }

    BannerAdLoaderEffect(
        style = style,
        canRequestAds = canRequestAds,
        adBlocked = adBlocked,
        detector = detector,
        appContext = activity?.applicationContext ?: context.applicationContext,
        slotKey = slot.key,
        onClearNativeAd = slot::clear,
        onNativeAdLoaded = {
            slot.show(it)
            onAdLoaded()
        },
        onUseBannerFallback = { useBannerFallback = it },
        onUseFirstPartyFallback = {
            useFirstPartyFallback = it
            if (it) onAdLoaded()
        },
        onAdFailed = onAdFailed,
    )

    RenderBannerOrFallback(
        canRequestAds = canRequestAds,
        useFirstPartyFallback = useFirstPartyFallback || (canRequestAds && adBlocked),
        useBannerFallback = useBannerFallback,
        nativeAdState = slot.ad,
        style = style,
        modifier = modifier,
        detector = detector,
        onAdLoaded = onAdLoaded,
        onShowFirstParty = {
            useFirstPartyFallback = true
            onAdLoaded()
        },
        onAdFailed = onAdFailed,
    )
}

private class AdSlot(val key: String) {
    var ad by mutableStateOf(NativeAdSlotStore.get(key))
        private set

    fun show(nativeAd: NativeAd) {
        NativeAdSlotStore.put(key, nativeAd)
        ad = nativeAd
    }

    fun clear() {
        NativeAdSlotStore.remove(key)
        ad = null
    }
}

/** The key is saved per lazy-list item, so a slot keeps its ad when it scrolls back into view. */
@Composable
private fun rememberAdSlot(): AdSlot {
    val key = rememberSaveable { UUID.randomUUID().toString() }
    return remember(key) { AdSlot(key) }
}

private fun nativeAdUnitId(): String =
    if (isDebugBuild) AdConfiguration.TEST_NATIVE_AD_UNIT_ID else AppBuildConfigHolder.current.admobNativeId

@Composable
private fun BannerAdLoaderEffect(
    slotKey: String,
    style: NativeAdStyle,
    canRequestAds: Boolean,
    adBlocked: Boolean,
    detector: AdBlockerDetector?,
    appContext: android.content.Context,
    onClearNativeAd: () -> Unit,
    onNativeAdLoaded: (NativeAd) -> Unit,
    onUseBannerFallback: (Boolean) -> Unit,
    onUseFirstPartyFallback: (Boolean) -> Unit,
    onAdFailed: (String) -> Unit,
) {
    LaunchedEffect(style, canRequestAds, adBlocked) {
        detector?.refreshNetworkSignals()
        if (adBlocked || detector?.isAdBlocked?.value == true) {
            onUseFirstPartyFallback(true)
            return@LaunchedEffect
        }
        if (!canRequestAds) {
            onClearNativeAd()
            onUseBannerFallback(false)
            handleDeniedConsent(detector, onUseFirstPartyFallback, onAdFailed)
            return@LaunchedEffect
        }
        NativeAdSlotStore.get(slotKey)?.let {
            onNativeAdLoaded(it)
            return@LaunchedEffect
        }
        val adUnitId = nativeAdUnitId()
        if (adUnitId.isBlank()) {
            onUseBannerFallback(true)
            return@LaunchedEffect
        }
        fetchNativeAd(appContext, adUnitId, style, detector, onNativeAdLoaded, onUseBannerFallback)
    }
}

private fun fetchNativeAd(
    appContext: android.content.Context,
    adUnitId: String,
    style: NativeAdStyle,
    detector: AdBlockerDetector?,
    onNativeAdLoaded: (NativeAd) -> Unit,
    onUseBannerFallback: (Boolean) -> Unit,
) {
    NativeAdCache.fetchOrLoadAd(
        context = appContext,
        adUnitId = adUnitId,
        placement = style.name.lowercase(),
        onAdLoaded = { ad -> detector?.recordAdLoaded(); onNativeAdLoaded(ad) },
        onAdFailed = { onUseBannerFallback(true) },
    )
}

private fun handleDeniedConsent(
    detector: AdBlockerDetector?,
    onUseFirstPartyFallback: (Boolean) -> Unit,
    onAdFailed: (String) -> Unit,
) {
    if (detector?.isPrivateDnsActive() == true) {
        detector.recordAdNetworkFailure()
        onUseFirstPartyFallback(true)
    } else {
        onUseFirstPartyFallback(false)
        onAdFailed("CONSENT_DENIED")
    }
}

@Composable
private fun RenderBannerOrFallback(
    canRequestAds: Boolean,
    useFirstPartyFallback: Boolean,
    useBannerFallback: Boolean,
    nativeAdState: NativeAd?,
    style: NativeAdStyle,
    modifier: Modifier,
    detector: AdBlockerDetector?,
    onAdLoaded: () -> Unit,
    onShowFirstParty: () -> Unit,
    onAdFailed: (String) -> Unit,
) {
    when {
        useFirstPartyFallback -> FirstPartyFallbackAdCard(modifier = modifier)
        !canRequestAds -> Unit
        useBannerFallback -> BannerFallbackAdView(
            style = style,
            onAdLoaded = onAdLoaded,
            onAdFailed = { err ->
                detector?.recordAdNetworkFailure()
                detector?.refreshNetworkSignals()
                if (detector?.isAdBlocked?.value == true || detector?.isPrivateDnsActive() == true) {
                    onShowFirstParty()
                } else {
                    onAdFailed(err)
                }
            },
            modifier = modifier,
        )
        nativeAdState != null -> NativeAdHostBox(nativeAdState = nativeAdState, style = style, modifier = modifier)
    }
}

@Composable
private fun NativeAdHostBox(
    nativeAdState: NativeAd,
    style: NativeAdStyle,
    modifier: Modifier,
) {
    Box(modifier = modifier) {
        AndroidView(
            factory = { ctx ->
                NativeAdView(ctx).apply {
                    tag = nativeAdState
                    bindAdView(ctx, this, nativeAdState, style)
                }
            },
            update = { nativeAdView ->
                if (nativeAdView.tag != nativeAdState) {
                    nativeAdView.tag = nativeAdState
                    bindAdView(nativeAdView.context, nativeAdView, nativeAdState, style)
                }
            },
            modifier = Modifier.fillMaxSize(),
        )
    }
}
