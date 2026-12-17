package com.dirzaaulia.footballclips.data.admob

import android.content.Context
import android.util.Log
import com.google.android.libraries.ads.mobile.sdk.common.LoadAdError
import com.google.android.libraries.ads.mobile.sdk.nativead.NativeAd
import com.google.android.libraries.ads.mobile.sdk.nativead.NativeAdLoader
import com.google.android.libraries.ads.mobile.sdk.nativead.NativeAdLoaderCallback
import com.google.android.libraries.ads.mobile.sdk.nativead.NativeAdRequest
import org.koin.core.context.GlobalContext
import java.util.Queue
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.ConcurrentLinkedQueue

private const val TAG_NATIVE = "AdMob_Native"

fun formatAdError(adError: LoadAdError, adType: String = "NATIVE"): String {
    val errorReason = when (adError.code) {
        LoadAdError.ErrorCode.INTERNAL_ERROR -> "INTERNAL_ERROR (Ad server returned an invalid response)"
        LoadAdError.ErrorCode.INVALID_REQUEST -> "INVALID_REQUEST (Invalid ad unit ID, missing parameter, or configuration issue)"
        LoadAdError.ErrorCode.NETWORK_ERROR -> "NETWORK_ERROR (Network connection failed or timed out)"
        LoadAdError.ErrorCode.NO_FILL -> "NO_FILL (Request successful, but no ad inventory was returned by AdMob network)"
        else -> "ERROR (${adError.code})"
    }
    val adSourceDetails = adError.responseInfo?.adSourceResponses?.joinToString("\n  - ") { adapter ->
        "${adapter.adapterClassName} (${adapter.name}): ${adapter.adError?.message ?: "OK"}"
    } ?: "Direct AdMob"

    return """
        ==================================================
        ADMOB $adType LOAD FAILED
        Error Code : ${adError.code}
        Reason     : $errorReason
        Message    : ${adError.message}
        Response ID: ${adError.responseInfo?.responseId ?: "N/A"}
        Ad Sources : 
          - $adSourceDetails
        ==================================================
    """.trimIndent()
}

/** 60s circuit breaker per ad unit after a NO_FILL. */
private class NoFillCooldown {
    private val until = ConcurrentHashMap<String, Long>()

    fun isActive(adUnitId: String): Boolean = System.currentTimeMillis() < (until[adUnitId] ?: 0L)

    fun mark(adUnitId: String) {
        until[adUnitId] = System.currentTimeMillis() + DURATION_MS
    }

    fun reset(adUnitId: String) {
        until.remove(adUnitId)
    }

    private companion object {
        const val DURATION_MS = 60 * 1000L
    }
}

object NativeAdCache {
    private const val MAX_CACHE_SIZE = 2
    private const val CACHE_EXPIRATION_MS = 60 * 60 * 1000L // 1 hour

    private class CachedNativeAd(
        val ad: NativeAd,
        val loadedTimestamp: Long = System.currentTimeMillis(),
    ) {
        fun isExpired(): Boolean = System.currentTimeMillis() - loadedTimestamp >= CACHE_EXPIRATION_MS
    }

    private val cache = ConcurrentHashMap<String, Queue<CachedNativeAd>>()
    private val noFill = NoFillCooldown()
    private val preloading = ConcurrentHashMap.newKeySet<String>()

    fun getAd(adUnitId: String): NativeAd? {
        val queue = cache[adUnitId] ?: return null
        while (queue.isNotEmpty()) {
            val cached = queue.poll() ?: continue
            if (cached.isExpired()) {
                Log.d(TAG_NATIVE, "EVICTING EXPIRED AD: NativeAd '${cached.ad.headline}' is older than 1 hour")
                cached.ad.destroy()
            } else {
                Log.d(TAG_NATIVE, "CACHE HIT: Serving preloaded NativeAd '${cached.ad.headline}' for unit $adUnitId")
                return cached.ad
            }
        }
        Log.d(TAG_NATIVE, "CACHE MISS: No preloaded NativeAd available in pool for unit $adUnitId")
        return null
    }

    fun putAd(adUnitId: String, ad: NativeAd) {
        val queue = cache.getOrPut(adUnitId) { ConcurrentLinkedQueue() }
        if (queue.size < MAX_CACHE_SIZE) {
            queue.offer(CachedNativeAd(ad))
            Log.d(TAG_NATIVE, "CACHED AD: NativeAd '${ad.headline}' stored in pool for $adUnitId (Pool size: ${queue.size}/$MAX_CACHE_SIZE)")
        } else {
            Log.d(TAG_NATIVE, "CACHE FULL: Pool limit ($MAX_CACHE_SIZE) reached for $adUnitId, destroying extra ad")
            ad.destroy()
        }
    }

    fun preloadAd(context: Context, adUnitId: String) {
        if (!ConsentController.canRequestAds.value) {
            clear()
            return
        }
        if (noFill.isActive(adUnitId)) {
            Log.d(TAG_NATIVE, "PRELOAD SKIPPED: Native unit in 60s NO_FILL cooldown")
            return
        }
        AdMobInitializer.runWhenInitialized(context) {
            val queue = cache.getOrPut(adUnitId) { ConcurrentLinkedQueue() }
            val needed = MAX_CACHE_SIZE - queue.size
            if (needed <= 0) {
                Log.d(TAG_NATIVE, "PRELOAD SKIPPED: Cache pool already full (${queue.size}/$MAX_CACHE_SIZE)")
                return@runWhenInitialized
            }
            if (!preloading.add(adUnitId)) return@runWhenInitialized

            requestPreload(adUnitId, needed)
        }
    }

    private fun requestPreload(adUnitId: String, needed: Int) {
        Log.d(TAG_NATIVE, "PRELOADING ADS: Requesting $needed native ads for $adUnitId")
        val request = NativeAdRequest.Builder(adUnitId, listOf(NativeAd.NativeAdType.NATIVE)).build()
        try {
            NativeAdLoader.load(request, needed, preloadCallback(adUnitId))
        } catch (t: Throwable) {
            preloading.remove(adUnitId)
            Log.e(TAG_NATIVE, "PRELOAD EXCEPTION: ${t.message}", t)
        }
    }

    private fun preloadCallback(adUnitId: String) = object : NativeAdLoaderCallback {
        override fun onNativeAdLoaded(nativeAd: NativeAd) {
            Log.d(TAG_NATIVE, "PRELOAD SUCCESS: NativeAd '${nativeAd.headline}' pre-fetched into pool")
            noFill.reset(adUnitId)
            GlobalContext.getOrNull()?.runCatching { get<AdBlockerDetector>() }?.getOrNull()?.recordAdLoaded()
            putAd(adUnitId, nativeAd)
        }

        override fun onAdFailedToLoad(adError: LoadAdError) {
            preloading.remove(adUnitId)
            Log.e(TAG_NATIVE, formatAdError(adError, "NATIVE PRELOAD"))
            if (adError.code == LoadAdError.ErrorCode.NO_FILL) {
                noFill.mark(adUnitId)
            } else if (adError.code == LoadAdError.ErrorCode.NETWORK_ERROR) {
                GlobalContext.getOrNull()?.runCatching { get<AdBlockerDetector>() }?.getOrNull()?.recordAdNetworkFailure()
            }
            AdMobDiagnostics.recordAdLoadFailure("native", "preload", adUnitId, adError.code, adError.message)
        }

        override fun onAdLoadingCompleted() {
            preloading.remove(adUnitId)
            Log.d(TAG_NATIVE, "PRELOAD BATCH COMPLETED: Pool size is now ${cache[adUnitId]?.size ?: 0}/$MAX_CACHE_SIZE")
        }
    }

    fun fetchOrLoadAd(
        context: Context,
        adUnitId: String,
        placement: String = "unknown",
        onAdLoaded: (NativeAd) -> Unit,
        onAdFailed: (String) -> Unit,
    ) {
        if (!ConsentController.canRequestAds.value) {
            clear()
            onAdFailed("CONSENT_DENIED")
            return
        }
        val cachedAd = getAd(adUnitId)
        if (cachedAd != null) {
            Log.d(TAG_NATIVE, "FETCH HIT: Serving preloaded NativeAd '${cachedAd.headline}'")
            AdMobDiagnostics.recordNativeFill(placement)
            onAdLoaded(cachedAd)
            preloadAd(context, adUnitId)
            return
        }

        if (noFill.isActive(adUnitId)) {
            Log.d(TAG_NATIVE, "FETCH BYPASSED: Native unit in NO_FILL cooldown, routing $placement to Banner fallback")
            onAdFailed("NO_FILL_COOLDOWN")
            return
        }

        AdMobInitializer.runWhenInitialized(context) {
            loadDirect(context, adUnitId, placement, onAdLoaded, onAdFailed)
        }
    }

    private fun loadDirect(
        context: Context,
        adUnitId: String,
        placement: String,
        onAdLoaded: (NativeAd) -> Unit,
        onAdFailed: (String) -> Unit,
    ) {
        Log.d(TAG_NATIVE, "FETCH MISS: Requesting native ad directly for $adUnitId ($placement)")
        val types = listOf(NativeAd.NativeAdType.NATIVE)
        val request = NativeAdRequest.Builder(adUnitId, types).build()
        try {
            NativeAdLoader.load(request, 1, object : NativeAdLoaderCallback {
                override fun onNativeAdLoaded(nativeAd: NativeAd) {
                    Log.d(TAG_NATIVE, "DIRECT NATIVE LOAD SUCCESS: NativeAd '${nativeAd.headline}' loaded")
                    noFill.reset(adUnitId)
                    GlobalContext.getOrNull()?.runCatching { get<AdBlockerDetector>() }?.getOrNull()?.recordAdLoaded()
                    AdMobDiagnostics.recordNativeFill(placement)
                    onAdLoaded(nativeAd)
                }

                override fun onAdFailedToLoad(adError: LoadAdError) {
                    Log.e(TAG_NATIVE, formatAdError(adError, "DIRECT NATIVE LOAD ($adUnitId)"))
                    if (adError.code == LoadAdError.ErrorCode.NO_FILL) {
                        noFill.mark(adUnitId)
                    } else if (adError.code == LoadAdError.ErrorCode.NETWORK_ERROR) {
                        GlobalContext.getOrNull()?.runCatching { get<AdBlockerDetector>() }?.getOrNull()?.recordAdNetworkFailure()
                    }
                    AdMobDiagnostics.recordAdLoadFailure("native", placement, adUnitId, adError.code, adError.message)
                    onAdFailed(adError.message)
                }
            })
        } catch (t: Throwable) {
            Log.e(TAG_NATIVE, "DIRECT NATIVE LOAD EXCEPTION: ${t.message}", t)
            AdMobDiagnostics.recordAdLoadFailure("native", placement, adUnitId, LoadAdError.ErrorCode.INTERNAL_ERROR, t.message ?: "Exception")
            onAdFailed(t.message ?: "Native ad load exception")
        }
    }

    fun clearAll() {
        NativeAdSlotStore.clear()
        clear()
    }

    fun clear() {
        cache.values.forEach { queue ->
            while (queue.isNotEmpty()) {
                queue.poll()?.ad?.destroy()
            }
        }
        cache.clear()
        preloading.clear()
        Log.d(TAG_NATIVE, "CACHE CLEARED: All cached NativeAds destroyed")
    }
}
