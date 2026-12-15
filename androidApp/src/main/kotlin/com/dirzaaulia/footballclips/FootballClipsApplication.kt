package com.dirzaaulia.footballclips

import android.app.Activity
import android.app.Application
import android.os.Bundle
import android.util.Log
import androidx.work.Configuration
import coil3.ImageLoader
import coil3.PlatformContext
import coil3.SingletonImageLoader
import coil3.svg.SvgDecoder
import com.dirzaaulia.footballclips.data.admob.AdMobInitializer
import com.dirzaaulia.footballclips.data.admob.AdMobManager
import com.dirzaaulia.footballclips.data.admob.ConsentController
import com.dirzaaulia.footballclips.data.billing.BillingManager
import com.dirzaaulia.footballclips.data.local.PreferenceManager
import com.dirzaaulia.footballclips.data.telemetry.AppCrashReporter
import com.dirzaaulia.footballclips.di.appModules
import com.dirzaaulia.footballclips.notification.NotificationHelper
import com.dirzaaulia.footballclips.util.ActivityHolder
import com.dirzaaulia.footballclips.util.AppBuildConfig
import com.dirzaaulia.footballclips.util.AppBuildConfigHolder
import com.dirzaaulia.footballclips.util.GeoCountryResolver
import com.google.firebase.crashlytics.FirebaseCrashlytics
import com.revenuecat.purchases.LogLevel
import com.revenuecat.purchases.Purchases
import com.revenuecat.purchases.PurchasesConfiguration
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.firstOrNull
import kotlinx.coroutines.launch
import org.koin.android.ext.koin.androidContext
import org.koin.core.context.GlobalContext
import org.koin.core.context.startKoin
import java.lang.ref.WeakReference

private const val TAG = "FootballClipsApp"

class FootballClipsApplication :
    Application(),
    SingletonImageLoader.Factory,
    Configuration.Provider {

    private val appScope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    override val workManagerConfiguration: Configuration
        get() = Configuration.Builder()
            .setMinimumLoggingLevel(if (BuildConfig.DEBUG) Log.DEBUG else Log.ERROR)
            .build()

    companion object {
        private var currentActivity: WeakReference<Activity>? = null

        fun getCurrentActivity(): Activity? = currentActivity?.get()
    }

    override fun newImageLoader(context: PlatformContext): ImageLoader = ImageLoader.Builder(context)
        .components {
            add(SvgDecoder.Factory())
        }
        .build()

    override fun onCreate() {
        super.onCreate()
        initBuildConfig()
        tagCrashlytics()

        // Sync cached UMP consent before telemetry flush or AdMob warmup
        val cachedConsent = runCatching { ConsentController.syncFromCache(this) }.getOrDefault(false)
        FirebaseConsentApplier.apply(this, cachedConsent)

        // Install real-time Crashlytics telemetry stream to Go API Gateway
        guarded("AppCrashReporter setup") { AppCrashReporter.install(this) }
        // Safeguard check to clean up empty or corrupted WorkDatabase files
        guarded("WorkDatabase safeguard check") { cleanupCorruptedWorkDb() }
        // Initialize RevenueCat before Koin DI resolves BillingManager
        initRevenueCat()
        // Initialize AdMob only if prior user consent already allows ad requests
        guarded("MobileAds initialization") {
            if (cachedConsent) AdMobInitializer.initialize(this)
        }

        // Initialize Koin DI
        startKoin {
            androidContext(this@FootballClipsApplication)
            modules(appModules + androidAnalyticsModule)
        }
        warmupGeoCountry()

        // Initialize Notification Channels eagerly
        guarded("Notification channel creation") { NotificationHelper.createNotificationChannels(this) }
        registerForegroundTracking()
    }

    private fun initBuildConfig() {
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
    }

    private fun tagCrashlytics() {
        runCatching {
            FirebaseCrashlytics.getInstance().apply {
                setCustomKey("release_track", BuildConfig.RELEASE_TRACK)
                setCustomKey("version_name", BuildConfig.VERSION_NAME)
                setCustomKey("version_code", BuildConfig.VERSION_CODE)
            }
        }
    }

    private fun initRevenueCat() {
        if (BuildConfig.REVENUECAT_API_KEY.isBlank()) {
            Log.e(TAG, "REVENUECAT_API_KEY is empty! Skipping RevenueCat initialization to prevent crash.")
            return
        }
        guarded("RevenueCat initialization") {
            Purchases.logLevel = if (BuildConfig.DEBUG) LogLevel.DEBUG else LogLevel.WARN
            Purchases.configure(
                PurchasesConfiguration.Builder(this, BuildConfig.REVENUECAT_API_KEY).build(),
            )
            Log.d(TAG, "RevenueCat initialized successfully")
        }
    }

    private fun registerForegroundTracking() {
        var startedActivities = 0
        registerActivityLifecycleCallbacks(object : ActivityLifecycleCallbacks {
            override fun onActivityCreated(activity: Activity, savedInstanceState: Bundle?) {
                rememberActivity(activity)
            }

            override fun onActivityStarted(activity: Activity) {
                val isForegroundReturn = startedActivities == 0
                startedActivities++
                rememberActivity(activity)
                if (isForegroundReturn) {
                    tryShowAppOpenAd(activity)
                }
            }

            override fun onActivityResumed(activity: Activity) {
                rememberActivity(activity)
            }

            override fun onActivityPaused(activity: Activity) { /* no-op */ }

            override fun onActivityStopped(activity: Activity) {
                startedActivities = (startedActivities - 1).coerceAtLeast(0)
            }

            override fun onActivitySaveInstanceState(activity: Activity, outState: Bundle) { /* no-op */ }

            override fun onActivityDestroyed(activity: Activity) {
                forgetActivity(activity)
            }
        })
    }

    private fun rememberActivity(activity: Activity) {
        currentActivity = WeakReference(activity)
        ActivityHolder.currentActivity = activity
    }

    private fun forgetActivity(activity: Activity) {
        if (currentActivity?.get() == activity) {
            currentActivity = null
        }
        if (ActivityHolder.currentActivity == activity) {
            ActivityHolder.currentActivity = null
        }
    }

    private fun tryShowAppOpenAd(activity: Activity) {
        guarded("App open ad") {
            val koin = GlobalContext.get()
            val prefs = koin.getOrNull<PreferenceManager>()
            val billing = koin.getOrNull<BillingManager>()
            appScope.launch {
                val forceFree = prefs?.isForceNonPremium?.firstOrNull() == true
                val removed = !forceFree &&
                    (billing?.isPremium?.value == true || prefs?.isAdsRemoved?.firstOrNull() == true)
                if (!removed) {
                    koin.getOrNull<AdMobManager>()?.showAppOpenIfAvailable(activity)
                }
            }
        }
    }

    private fun warmupGeoCountry() {
        appScope.launch(Dispatchers.IO) {
            runCatching {
                GlobalContext.get().getOrNull<GeoCountryResolver>()?.refreshIfNeeded()
            }
        }
    }

    private fun cleanupCorruptedWorkDb() {
        val workDb = getDatabasePath("androidx.work.workdb")
        if (workDb.exists() && workDb.length() == 0L) {
            deleteDatabase("androidx.work.workdb")
        }
    }

    /**
     * Startup must never crash because a third-party SDK (RevenueCat, AdMob, Crashlytics
     * helpers) fails to initialise, so every optional step is isolated here and only logged.
     */
    @Suppress("TooGenericExceptionCaught")
    private inline fun guarded(label: String, block: () -> Unit) {
        try {
            block()
        } catch (t: Throwable) {
            Log.e(TAG, "$label failed: ${t.message}")
        }
    }
}
