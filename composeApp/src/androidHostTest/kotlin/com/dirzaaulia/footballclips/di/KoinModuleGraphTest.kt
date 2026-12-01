package com.dirzaaulia.footballclips.di

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import com.dirzaaulia.footballclips.data.auth.AuthSessionStorage
import com.dirzaaulia.footballclips.data.auth.GoogleSignInGateway
import com.dirzaaulia.footballclips.data.auth.StoredAuthSession
import com.dirzaaulia.footballclips.data.notification.NoOpNotificationTopicManager
import com.dirzaaulia.footballclips.data.notification.NotificationTopicManager
import com.dirzaaulia.footballclips.data.repository.EspnSummaryRepository
import com.dirzaaulia.footballclips.data.repository.OracleVmRepository
import com.dirzaaulia.footballclips.data.repository.ProfilesRepository
import com.dirzaaulia.footballclips.data.repository.ShortsRepository
import com.dirzaaulia.footballclips.testutil.FakeOracleVmRepository
import com.dirzaaulia.footballclips.testutil.FakeShortsRepository
import io.ktor.client.HttpClient
import org.junit.Assert.assertNotNull
import org.junit.Test
import org.junit.runner.RunWith
import org.koin.android.ext.koin.androidContext
import org.koin.dsl.koinApplication
import org.koin.dsl.module
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class KoinModuleGraphTest {

    @Test
    fun appModules_resolveCoreRepositoriesAndGraphCleanly() {
        val context: Context = ApplicationProvider.getApplicationContext()
        val testOverrides = module {
            single<NotificationTopicManager> { NoOpNotificationTopicManager() }
            single<GoogleSignInGateway> {
                object : GoogleSignInGateway {
                    override suspend fun signIn(): Result<String> = Result.failure(IllegalStateException("Stub"))
                    override suspend fun signOut() = Unit
                }
            }
            single<AuthSessionStorage> {
                object : AuthSessionStorage {
                    override suspend fun load(): StoredAuthSession? = null
                    override suspend fun save(session: StoredAuthSession) = Unit
                    override suspend fun clear() = Unit
                }
            }
            single<HttpClient> { HttpClient() }
            single<OracleVmRepository> { FakeOracleVmRepository() }
            single<ShortsRepository> { FakeShortsRepository() }
        }

        val koinApp = koinApplication {
            allowOverride(true)
            androidContext(context)
            modules(appModules + testOverrides)
        }
        try {
            val koin = koinApp.koin
            assertNotNull(koin.get<OracleVmRepository>())
            assertNotNull(koin.get<EspnSummaryRepository>())
            assertNotNull(koin.get<ProfilesRepository>())
            assertNotNull(koin.get<ShortsRepository>())
        } finally {
            koinApp.close()
        }
    }
}
