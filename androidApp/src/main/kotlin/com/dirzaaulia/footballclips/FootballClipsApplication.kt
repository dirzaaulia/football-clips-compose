package com.dirzaaulia.footballclips

import android.app.Application
import android.app.Activity
import android.os.Bundle
import android.util.Log
import androidx.work.Configuration
import coil3.ImageLoader
import coil3.PlatformContext
import coil3.SingletonImageLoader
import coil3.svg.SvgDecoder
import com.dirzaaulia.footballclips.di.appModules
import com.dirzaaulia.footballclips.data.admob.AdMobInitializer
import com.dirzaaulia.footballclips.data.admob.ConsentController
import com.dirzaaulia.footballclips.data.telemetry.AppCrashReporter
import com.dirzaaulia.footballclips.util.AppBuildConfig
import com.dirzaaulia.footballclips.util.AppBuildConfigHolder
import com.google.firebase.crashlytics.FirebaseCrashlytics
import com.revenuecat.purchases.LogLevel
import com.revenuecat.purchases.Purchases
import com.revenuecat.purchases.PurchasesConfiguration
import java.lang.ref.WeakReference
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.firstOrNull
import kotlinx.coroutines.launch
import org.koin.android.ext.koin.androidContext
import org.koin.core.context.startKoin

class FootballClipsApplication : Application(), SingletonImageLoader.Factory, Configuration.Provider {

    private val appScope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    override val workManagerConfiguration: Configuration
        get() = Configuration.Builder()
            .setMinimumLoggingLevel(if (BuildConfig.DEBUG) Log.DEBUG else Log.ERROR)
            .build()

    companion object {
        private var currentActivity: WeakReference<Activity>? = null

        fun getCurrentActivity(): Activity? {
            return currentActivity?.get()
        }
    }

    override fun newImageLoader(context: PlatformContext): ImageLoader {
        return ImageLoader.Builder(context)
            .components {
                add(SvgDecoder.Factory())
            }
            .build()
    }

    override fun onCreate() {
        super.onCreate()

        AppBuildConfigHolder.initialize(
            AppBuildConfig(
                isDebug = BuildConfig.DEBUG,
                releaseTrack = BuildConfig.RELEASE_TRACK,
                versionName = BuildConfig.VERSION_NAME,
                versionCode = BuildConfig.VERSION_CODE.toLong(),
                databaseUrl = BuildConfig.DATABASE_URL,
                apiGatewayUrl = BuildConfig.API_GATEWAY_URL,
                googleWebClientId = BuildConfig.GOOGLE_WEB_CLIENT_ID,
                revenueCatApiKey = BuildConfig.REVENUECAT_API_KEY,
                admobAppId = BuildConfig.ADMOB_APP_ID,
                admobBannerId = BuildConfig.ADMOB_BANNER_ID,
                admobNativeId = BuildConfig.ADMOB_NATIVE_ID,
                admobInterstitialId = BuildConfig.ADMOB_INTERSTITIAL_ID,
                admobAppOpenId = BuildConfig.ADMOB_APP_OPEN_ID,
            ),
        )

        runCatching {
            FirebaseCrashlytics.getInstance().apply {
                setCustomKey("release_track", BuildConfig.RELEASE_TRACK)
                setCustomKey("version_name", BuildConfig.VERSION_NAME)
                setCustomKey("version_code", BuildConfig.VERSION_CODE)
            }
        }

        // Sync cached UMP consent before telemetry flush or AdMob warmup
        val cachedConsent = runCatching { ConsentController.syncFromCache(this) }.getOrDefault(false)
        FirebaseConsentApplier.apply(this, cachedConsent)

        // Install real-time Crashlytics telemetry stream to Go API Gateway
        try {
            AppCrashReporter.install(this)
        } catch (t: Throwable) {
            Log.w("FootballClipsApp", "AppCrashReporter setup failed: ${t.message}")
        }

        // Safeguard check to clean up empty or corrupted WorkDatabase files
        cleanupCorruptedWorkDb()

        // Initialize RevenueCat before Koin DI resolves BillingManager
        if (BuildConfig.REVENUECAT_API_KEY.isNotBlank()) {
            try {
                Purchases.logLevel = if (BuildConfig.DEBUG) LogLevel.DEBUG else LogLevel.WARN
                Purchases.configure(
                    PurchasesConfiguration.Builder(this, BuildConfig.REVENUECAT_API_KEY).build()
                )
                Log.d("FootballClipsApp", "RevenueCat initialized successfully")
            } catch (t: Throwable) {
                Log.e("FootballClipsApp", "RevenueCat initialization failed: ${t.message}")
            }
        } else {
            Log.e("FootballClipsApp", "REVENUECAT_API_KEY is empty! Skipping RevenueCat initialization to prevent crash.")
        }

        // Initialize AdMob only if prior user consent already allows ad requests
        try {
            if (cachedConsent) {
                AdMobInitializer.initialize(this)
            }
        } catch (t: Throwable) {
            Log.e("FootballClipsApp", "MobileAds initialization error in Application: ${t.message}")
        }

        // Initialize Koin DI
        startKoin {
            androidContext(this@FootballClipsApplication)
            modules(appModules + androidAnalyticsModule)
        }
        warmupGeoCountry()

        // Initialize Notification Channels eagerly
        try {
            com.dirzaaulia.footballclips.notification.NotificationHelper.createNotificationChannels(this)
        } catch (t: Throwable) {
            Log.e("FootballClipsApp", "Failed to create notification channels: ${t.message}")
        }


        var startedActivities = 0
        registerActivityLifecycleCallbacks(object : ActivityLifecycleCallbacks {
            override fun onActivityCreated(activity: Activity, savedInstanceState: Bundle?) {
                currentActivity = WeakReference(activity)
                com.dirzaaulia.footballclips.util.ActivityHolder.currentActivity = activity
            }
            override fun onActivityStarted(activity: Activity) {
                val isForegroundReturn = startedActivities == 0
                startedActivities++
                currentActivity = WeakReference(activity)
                com.dirzaaulia.footballclips.util.ActivityHolder.currentActivity = activity
                if (isForegroundReturn) {
                    tryShowAppOpenAd(activity)
                }
            }
            override fun onActivityResumed(activity: Activity) {
                currentActivity = WeakReference(activity)
                com.dirzaaulia.footballclips.util.ActivityHolder.currentActivity = activity
            }
            override fun onActivityPaused(activity: Activity) {}
            override fun onActivityStopped(activity: Activity) {
                startedActivities = (startedActivities - 1).coerceAtLeast(0)
            }
            override fun onActivitySaveInstanceState(activity: Activity, outState: Bundle) {}
            override fun onActivityDestroyed(activity: Activity) {
                if (currentActivity?.get() == activity) {
                    currentActivity = null
                }
                if (com.dirzaaulia.footballclips.util.ActivityHolder.currentActivity == activity) {
                    com.dirzaaulia.footballclips.util.ActivityHolder.currentActivity = null
                }
            }
        })
    }

    private fun tryShowAppOpenAd(activity: Activity) {
        try {
            val koin = org.koin.core.context.GlobalContext.get()
            val prefs = koin.getOrNull<com.dirzaaulia.footballclips.data.local.PreferenceManager>()
            val billing = koin.getOrNull<com.dirzaaulia.footballclips.data.billing.BillingManager>()
            appScope.launch {
                val forceFree = prefs?.isForceNonPremium?.firstOrNull() == true
                val removed = if (forceFree) false else (billing?.isPremium?.value == true || prefs?.isAdsRemoved?.firstOrNull() == true)
                if (!removed) {
                    koin.getOrNull<com.dirzaaulia.footballclips.data.admob.AdMobManager>()
                        ?.showAppOpenIfAvailable(activity)
                }
            }
        } catch (_: Throwable) {}
    }

    private fun warmupGeoCountry() {
        appScope.launch(Dispatchers.IO) {
            runCatching {
                org.koin.core.context.GlobalContext.get()
                    .getOrNull<com.dirzaaulia.footballclips.util.GeoCountryResolver>()
                    ?.refreshIfNeeded()
            }
        }
    }

    private fun cleanupCorruptedWorkDb() {
        try {
            val workDb = getDatabasePath("androidx.work.workdb")
            if (workDb.exists() && workDb.length() == 0L) {
                deleteDatabase("androidx.work.workdb")
            }
        } catch (t: Throwable) {
            Log.w("FootballClipsApp", "Safeguard check for WorkDatabase failed: ${t.message}")
        }
    }
}
