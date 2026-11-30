package com.dirzaaulia.footballclips.di

import com.dirzaaulia.footballclips.data.analytics.AppAnalytics
import com.dirzaaulia.footballclips.data.analytics.AppAnalyticsImpl
import com.dirzaaulia.footballclips.data.constants.DatabaseConstants
import com.dirzaaulia.footballclips.data.repository.EspnSummaryRepository
import com.dirzaaulia.footballclips.data.repository.EspnSummaryRepositoryImpl
import com.dirzaaulia.footballclips.data.repository.OracleVmRepository
import com.dirzaaulia.footballclips.data.repository.OracleVmRepositoryImpl
import com.dirzaaulia.footballclips.data.repository.ProfilesRepository
import com.dirzaaulia.footballclips.data.repository.ProfilesRepositoryImpl
import com.dirzaaulia.footballclips.data.telemetry.DeviceTelemetrySync
import com.dirzaaulia.footballclips.ui.home.HomeViewModel
import com.dirzaaulia.footballclips.ui.score.FixturesViewModel
import com.dirzaaulia.footballclips.ui.score.StandingsViewModel
import com.dirzaaulia.footballclips.data.repository.ShortsRepository
import com.dirzaaulia.footballclips.data.repository.ShortsRepositoryImpl
import com.dirzaaulia.footballclips.ui.shorts.ShortsViewModel
import io.github.jan.supabase.SupabaseClient
import io.github.jan.supabase.auth.Auth
import io.github.jan.supabase.auth.auth
import io.github.jan.supabase.compose.auth.ComposeAuth
import io.github.jan.supabase.compose.auth.composeAuth
import io.github.jan.supabase.compose.auth.googleNativeLogin
import io.github.jan.supabase.createSupabaseClient
import io.github.jan.supabase.postgrest.Postgrest
import io.github.jan.supabase.postgrest.postgrest
import org.koin.core.module.Module
import org.koin.core.module.dsl.viewModel
import org.koin.dsl.module

expect val platformModule: Module

val databaseModule = module {
    single<SupabaseClient> {
        createSupabaseClient(
            supabaseUrl = DatabaseConstants.DATABASE_URL,
            supabaseKey = DatabaseConstants.DATABASE_ANON_KEY,
        ) {
            install(Auth)
            install(Postgrest)
            install(ComposeAuth) {
                googleNativeLogin(serverClientId = DatabaseConstants.GOOGLE_WEB_CLIENT_ID)
            }
        }
    }
    single<Auth> { get<SupabaseClient>().auth }
    single<Postgrest> { get<SupabaseClient>().postgrest }
    single<ComposeAuth> { get<SupabaseClient>().composeAuth }
}

val dataModule = module {
    single { DeviceTelemetrySync(get()) }
    single<AppAnalytics> { AppAnalyticsImpl(get()) }
    single<EspnSummaryRepository> { EspnSummaryRepositoryImpl(get()) }
    single<OracleVmRepository> { OracleVmRepositoryImpl(get(), get()) }
    single<ProfilesRepository> { ProfilesRepositoryImpl(get(), get()) }
    single<ShortsRepository> { ShortsRepositoryImpl(get()) }
}

val viewModelModule = module {
    viewModel {
        HomeViewModel(
            oracleVmRepository = get(),
            preferenceManager = get(),
            billingManager = get(),
            adMobManager = get(),
            profilesRepository = get(),
            appAnalytics = get(),
        )
    }
    viewModel {
        FixturesViewModel(
            oracleVmRepository = get(),
            preferenceManager = get(),
            billingManager = get(),
            profilesRepository = get(),
        )
    }
    viewModel {
        StandingsViewModel(
            oracleVmRepository = get(),
            preferenceManager = get(),
            billingManager = get(),
            profilesRepository = get(),
        )
    }
    viewModel {
        ShortsViewModel(
            repository = get(),
            billingManager = get(),
            preferenceManager = get(),
            appAnalytics = getOrNull(),
        )
    }
}

val appModules = listOf(platformModule, databaseModule, dataModule, viewModelModule)

