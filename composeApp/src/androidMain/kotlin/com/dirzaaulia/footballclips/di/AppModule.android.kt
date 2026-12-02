package com.dirzaaulia.footballclips.di

import com.chuckerteam.chucker.api.ChuckerInterceptor
import com.dirzaaulia.footballclips.data.admob.AdMobManager
import com.dirzaaulia.footballclips.data.admob.RewardedAdManager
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
import org.koin.android.ext.koin.androidContext
import org.koin.core.module.Module
import org.koin.dsl.module
import java.io.File

actual val platformModule: Module = module {
    single<GoogleSignInGateway> { AndroidGoogleSignInGateway(androidContext()) }
    single<AuthSessionStorage> { AndroidAuthSessionStorage(androidContext()) }
    single { PreferenceManager(androidContext(), getOrNull(), getOrNull(), getOrNull()) }
    single<BillingManager> { AndroidBillingManager(androidContext(), getOrNull()) }
    single { AdMobManager(androidContext(), getOrNull()) }
    single { RewardedAdManager(androidContext()) }
    single<HttpClient> {
        val cacheDir = File(androidContext().cacheDir, "ktor_http_cache")
        HttpClient(OkHttp) {
            engine {
                addInterceptor(ChuckerInterceptor.Builder(androidContext()).build())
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
