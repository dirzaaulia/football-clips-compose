package com.dirzaaulia.footballclips.data.analytics

import io.ktor.client.HttpClient
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.cancel
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class AppAnalyticsImplTest {

    @Test
    fun forwardsEventsToPlatformSinkWhenConsentAndBuildEnabled() {
        val captured = mutableListOf<Pair<String, Map<String, String>>>()
        val scope = CoroutineScope(Job()).apply { cancel() }
        val analytics = AppAnalyticsImpl(
            client = HttpClient(),
            scope = scope,
            canCollectAnalytics = { true },
            isTelemetryEnabledBuild = { true },
            platformSink = PlatformAnalyticsSink { name, props ->
                captured.add(name to props)
            },
        )

        analytics.trackScreenView(screenName = "home", tab = "Highlights")

        assertEquals(1, captured.size)
        assertEquals("screen_view", captured[0].first)
        assertEquals("home", captured[0].second["screen_name"])
        assertEquals("Highlights", captured[0].second["tab"])
        assertTrue(captured[0].second.containsKey("session_id"))
    }

    @Test
    fun suppressesPlatformSinkWhenConsentDenied() {
        val captured = mutableListOf<String>()
        val scope = CoroutineScope(Job()).apply { cancel() }
        val analytics = AppAnalyticsImpl(
            client = HttpClient(),
            scope = scope,
            canCollectAnalytics = { false },
            isTelemetryEnabledBuild = { true },
            platformSink = PlatformAnalyticsSink { name, _ -> captured.add(name) },
        )

        analytics.trackScreenView(screenName = "home")

        assertTrue(captured.isEmpty())
    }
}
