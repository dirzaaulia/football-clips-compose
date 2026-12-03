package com.dirzaaulia.footballclips.di

import com.dirzaaulia.footballclips.data.affiliate.AffiliateOfferRepository
import com.dirzaaulia.footballclips.data.affiliate.AffiliateOfferRepositoryImpl
import com.dirzaaulia.footballclips.data.analytics.AppAnalytics
import com.dirzaaulia.footballclips.data.analytics.AppAnalyticsImpl
import com.dirzaaulia.footballclips.data.analytics.PlatformAnalyticsSink
import com.dirzaaulia.footballclips.util.GeoCountryResolver
import com.dirzaaulia.footballclips.data.repository.EspnSummaryRepository
import com.dirzaaulia.footballclips.data.repository.EspnSummaryRepositoryImpl
import com.dirzaaulia.footballclips.data.repository.MatchPollRepository
import com.dirzaaulia.footballclips.data.repository.MatchPollRepositoryImpl
import com.dirzaaulia.footballclips.data.repository.MatchTacticsRepository
import com.dirzaaulia.footballclips.data.repository.MatchTacticsRepositoryImpl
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
import org.koin.core.module.Module
import org.koin.core.module.dsl.viewModel
import org.koin.dsl.module

expect val platformModule: Module

val dataModule = module {
    single { DeviceTelemetrySync(get()) }
    single { GeoCountryResolver(get()) }
    single<AppAnalytics> {
        AppAnalyticsImpl(
            client = get(),
            platformSink = getOrNull() ?: PlatformAnalyticsSink.NoOp,
        )
    }
    single<AffiliateOfferRepository> { AffiliateOfferRepositoryImpl(get()) }
    single<EspnSummaryRepository> { EspnSummaryRepositoryImpl(get()) }
    single<MatchPollRepository> { MatchPollRepositoryImpl(get()) }
    single<MatchTacticsRepository> { MatchTacticsRepositoryImpl(get()) }
    single<OracleVmRepository> { OracleVmRepositoryImpl(get(), get()) }
    single<ProfilesRepository> { ProfilesRepositoryImpl(get(), get(), get(), getOrNull()) }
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
            profilesRepository = get(),
            appAnalytics = getOrNull(),
        )
    }
}

val appModules = listOf(platformModule, dataModule, viewModelModule)

