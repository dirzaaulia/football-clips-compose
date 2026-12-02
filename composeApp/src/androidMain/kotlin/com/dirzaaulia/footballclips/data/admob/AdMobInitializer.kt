package com.dirzaaulia.footballclips.data.admob

import android.content.Context
import android.util.Log
import com.dirzaaulia.footballclips.util.AppBuildConfigHolder
import com.dirzaaulia.footballclips.util.isDebugBuild
import com.google.android.libraries.ads.mobile.sdk.MobileAds
import com.google.android.libraries.ads.mobile.sdk.common.RequestConfiguration
import com.google.android.libraries.ads.mobile.sdk.initialization.InitializationConfig
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import java.util.concurrent.ConcurrentLinkedQueue
import java.util.concurrent.atomic.AtomicBoolean

private const val TAG = "AdMobInitializer"

object AdMobInitializer {
    private val isInitialized = AtomicBoolean(false)
    private val isInitializing = AtomicBoolean(false)
    private val pendingCallbacks = ConcurrentLinkedQueue<() -> Unit>()

    private val mainScope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    fun isInitialized(): Boolean = isInitialized.get()

    fun initialize(context: Context, onInitialized: (() -> Unit)? = null) {
        if (isInitialized.get()) {
            onInitialized?.let { mainScope.launch { it() } }
            return
        }

        onInitialized?.let { pendingCallbacks.add(it) }

        if (!ConsentController.syncFromCache(context)) {
            return
        }

        if (!isInitializing.compareAndSet(false, true)) {
            return
        }

        CoroutineScope(SupervisorJob() + Dispatchers.IO).launch {
            try {
                val requestConfig = if (isDebugBuild) {
                    val testDeviceIds = listOf("33BE2250B43518CCDA7DE426D04EE231")
                    RequestConfiguration.Builder()
                        .setTestDeviceIds(testDeviceIds)
                        .build()
                } else {
                    RequestConfiguration.Builder().build()
                }

                val admobAppId = if (isDebugBuild) {
                    AppBuildConfigHolder.current.admobAppId.ifBlank { "ca-app-pub-3940256099942544~3347511713" }
                } else {
                    AppBuildConfigHolder.current.admobAppId
                }
                if (admobAppId.isBlank()) {
                    isInitializing.set(false)
                    return@launch
                }
                Log.d(TAG, "INITIALIZING ADMOB SDK (App ID configured)")

                MobileAds.initialize(
                    context.applicationContext,
                    InitializationConfig.Builder(admobAppId).build(),
                ) {
                    // Next-Gen SDK requires initialization before other MobileAds calls.
                    // Configure requests before releasing any queued ad loads.
                    MobileAds.setRequestConfiguration(requestConfig)
                    isInitialized.set(true)
                    isInitializing.set(false)
                    Log.d(TAG, "ADMOB SDK INITIALIZED SUCCESSFULLY")

                    mainScope.launch {
                        while (pendingCallbacks.isNotEmpty()) {
                            try {
                                pendingCallbacks.poll()?.invoke()
                            } catch (t: Throwable) {
                                Log.e(TAG, "ERROR IN PENDING INITIALIZATION CALLBACK: ${t.message}", t)
                            }
                        }
                    }
                }
            } catch (t: Throwable) {
                isInitializing.set(false)
                Log.e(TAG, "ADMOB INITIALIZATION EXCEPTION: ${t.message}", t)
            }
        }
    }

    fun runWhenInitialized(context: Context, action: () -> Unit) {
        if (isInitialized.get()) {
            action()
        } else {
            initialize(context, action)
        }
    }
}
