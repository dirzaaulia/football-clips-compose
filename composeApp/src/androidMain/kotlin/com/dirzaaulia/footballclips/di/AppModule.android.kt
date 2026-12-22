package com.dirzaaulia.footballclips.di

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import com.chuckerteam.chucker.api.ChuckerInterceptor
import com.dirzaaulia.footballclips.data.admob.AdBlockerDetector
import com.dirzaaulia.footballclips.data.admob.AdMobManager
import com.dirzaaulia.footballclips.data.auth.AndroidAuthSessionStorage
import com.dirzaaulia.footballclips.data.auth.AndroidGoogleSignInGateway
import com.dirzaaulia.footballclips.data.auth.AuthSessionStorage
import com.dirzaaulia.footballclips.data.auth.GoogleSignInGateway
import com.dirzaaulia.footballclips.data.billing.AndroidBillingManager
import com.dirzaaulia.footballclips.data.billing.BillingManager
import com.dirzaaulia.footballclips.data.local.PreferenceManager
import io.ktor.client.HttpClient
import io.ktor.client.engine.okhttp.OkHttp
import io.ktor.client.plugins.HttpRequestRetry
import io.ktor.client.plugins.HttpTimeout
import io.ktor.client.plugins.contentnegotiation.ContentNegotiation
import io.ktor.serialization.kotlinx.json.json
import kotlinx.serialization.json.Json
import okhttp3.Cache
import okhttp3.CacheControl
import okhttp3.Interceptor
import org.koin.android.ext.koin.androidContext
import org.koin.core.module.Module
import org.koin.dsl.module
import java.io.File
import java.util.concurrent.TimeUnit

actual val platformModule: Module = module {
    single<GoogleSignInGateway> { AndroidGoogleSignInGateway(androidContext()) }
    single<AuthSessionStorage> { AndroidAuthSessionStorage(androidContext()) }
    single { PreferenceManager(androidContext(), getOrNull(), getOrNull(), getOrNull()) }
    single<BillingManager> { AndroidBillingManager(androidContext(), getOrNull()) }
    single { AdBlockerDetector(androidContext()) }
    single { AdMobManager(androidContext(), getOrNull()) }
    single<HttpClient> {
        val appContext = androidContext().applicationContext
        val cacheDir = File(appContext.cacheDir, "ktor_http_cache")
        HttpClient(OkHttp) {
            engine {
                addInterceptor(ChuckerInterceptor.Builder(appContext).build())
                addInterceptor(buildOfflineStaleCacheInterceptor(appContext))
                config {
                    cache(Cache(cacheDir, 20L * 1024L * 1024L))
                }
            }
            install(HttpTimeout) {
                requestTimeoutMillis = 20_000L
                connectTimeoutMillis = 10_000L
                socketTimeoutMillis = 20_000L
            }
            install(HttpRequestRetry) {
                retryOnExceptionOrServerErrors(maxRetries = 2)
                exponentialDelay()
            }
            install(ContentNegotiation) {
                json(
                    Json {
                        ignoreUnknownKeys = true
                        prettyPrint = false
                        isLenient = true
                        coerceInputValues = true
                    },
                )
            }
        }
    }
}

private fun buildOfflineStaleCacheInterceptor(context: Context): Interceptor {
    return Interceptor { chain ->
        val original = chain.request()
        val path = original.url.encodedPath
        val request = if (original.method == "GET" && !hasValidatedNetwork(context)) {
            when {
                path.contains("/v1/me/entitlement") || path.endsWith("/playback") -> original
                path.contains("/competitions") || path.contains("/supported_clubs") ->
                    original.newBuilder()
                        .cacheControl(CacheControl.Builder().onlyIfCached().maxStale(7, TimeUnit.DAYS).build())
                        .build()
                else ->
                    original.newBuilder()
                        .cacheControl(CacheControl.Builder().onlyIfCached().maxStale(10, TimeUnit.MINUTES).build())
                        .build()
            }
        } else {
            original
        }
        chain.proceed(request)
    }
}

private fun hasValidatedNetwork(context: Context): Boolean {
    val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return true
    val network = cm.activeNetwork ?: return false
    val caps = cm.getNetworkCapabilities(network) ?: return false
    return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
}
