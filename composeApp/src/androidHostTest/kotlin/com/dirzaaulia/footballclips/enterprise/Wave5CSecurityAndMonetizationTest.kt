package com.dirzaaulia.footballclips.enterprise

import com.dirzaaulia.footballclips.data.admob.evaluateAdBlockSignals
import com.dirzaaulia.footballclips.data.affiliate.AffiliateOfferRepositoryImpl
import com.dirzaaulia.footballclips.data.analytics.AppAnalyticsImpl
import com.dirzaaulia.footballclips.data.auth.AuthSessionCipher
import com.dirzaaulia.footballclips.data.model.remote.PassNodeDto
import com.dirzaaulia.footballclips.data.model.remote.ShotEventDto
import com.dirzaaulia.footballclips.data.repository.MatchPollRepositoryImpl
import com.dirzaaulia.footballclips.data.telemetry.AppCrashReporter
import com.dirzaaulia.footballclips.domain.model.PitchPlay
import com.dirzaaulia.footballclips.ui.score.companion.findClosestPassNode
import com.dirzaaulia.footballclips.ui.score.companion.findClosestShot
import com.dirzaaulia.footballclips.ui.score.companion.resolvePlayTeamColor
import com.dirzaaulia.footballclips.ui.score.companion.resolveRatingColors
import com.sun.net.httpserver.HttpServer
import io.ktor.client.HttpClient
import io.ktor.client.engine.okhttp.OkHttp
import io.ktor.client.plugins.contentnegotiation.ContentNegotiation
import io.ktor.serialization.kotlinx.json.json
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.net.InetSocketAddress
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicReference

@OptIn(ExperimentalCoroutinesApi::class)
class Wave5CSecurityAndMonetizationTest {

    private fun buildClient(): HttpClient = HttpClient(OkHttp) {
        install(ContentNegotiation) {
            json(Json { ignoreUnknownKeys = true })
        }
    }

    @Test
    fun authSessionCipher_rejectsLegacyPlaintextWithoutEncryptedPrefix() {
        assertNull(AuthSessionCipher.decrypt("""{"access_token":"secret"}"""))
        assertNull(AuthSessionCipher.decrypt("plain_token"))
    }

    @Test
    fun adBlockerSignals_distinguishesOfflineVsPrivateDnsVsFailures() {
        assertFalse(evaluateAdBlockSignals(hasValidatedNetwork = false, privateDnsActive = true, privateDnsHost = "dns.adguard.com", consecutiveNetworkFailures = 5))
        assertTrue(evaluateAdBlockSignals(hasValidatedNetwork = true, privateDnsActive = true, privateDnsHost = "dns.adguard-dns.com", consecutiveNetworkFailures = 0))
        assertFalse(evaluateAdBlockSignals(hasValidatedNetwork = true, privateDnsActive = true, privateDnsHost = "one.one.one.one", consecutiveNetworkFailures = 0))
        assertTrue(evaluateAdBlockSignals(hasValidatedNetwork = true, privateDnsActive = true, privateDnsHost = "one.one.one.one", consecutiveNetworkFailures = 1))
        assertFalse(evaluateAdBlockSignals(hasValidatedNetwork = true, privateDnsActive = false, privateDnsHost = null, consecutiveNetworkFailures = 1))
        assertTrue(evaluateAdBlockSignals(hasValidatedNetwork = true, privateDnsActive = false, privateDnsHost = null, consecutiveNetworkFailures = 2))
    }

    @Test
    fun analyticsAndCrashReporter_respectConsentGateAndStripEmailPii() = runTest {
        val postedBody = AtomicReference<String?>(null)
        val latch = CountDownLatch(1)
        val server = HttpServer.create(InetSocketAddress("127.0.0.1", 0), 0)
        server.createContext("/v1/analytics/events") { exchange ->
            postedBody.set(exchange.requestBody.readBytes().decodeToString())
            val ok = """{"status":"ok"}""".toByteArray()
            exchange.sendResponseHeaders(200, ok.size.toLong())
            exchange.responseBody.use { it.write(ok) }
            latch.countDown()
        }
        server.start()
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
        val client = buildClient()
        try {
            val baseUrl = "http://127.0.0.1:${server.address.port}"
            var consent = false
            val analytics = AppAnalyticsImpl(
                client = client,
                scope = scope,
                apiBaseUrl = baseUrl,
                canCollectAnalytics = { consent },
                isTelemetryEnabledBuild = { true },
            )
            analytics.trackSignIn(userId = "u1", email = "user@example.com")
            Thread.sleep(100L)
            assertNull(postedBody.get())

            consent = true
            analytics.trackSignIn(userId = "u1", email = "user@example.com")
            assertTrue("Expected analytics POST after consent", latch.await(3, TimeUnit.SECONDS))
            val payload = postedBody.get()
            assertNotNull(payload)
            assertFalse(payload!!.contains("user@example.com"))

            var crashRecorded = 0
            AppCrashReporter.resetForTests()
            AppCrashReporter.isProductionProvider = { false }
            AppCrashReporter.consentProvider = { false }
            AppCrashReporter.crashlyticsRecorder = { crashRecorded++ }
            AppCrashReporter.recordException(IllegalStateException("blocked"))
            assertEquals(0, crashRecorded)

            AppCrashReporter.consentProvider = { true }
            AppCrashReporter.recordException(IllegalStateException("allowed"))
            assertEquals(1, crashRecorded)
        } finally {
            AppCrashReporter.resetForTests()
            scope.cancel()
            client.close()
            server.stop(0)
        }
    }

    @Test
    fun affiliateOfferRepository_parsesGatewayAndFallsBackOnError() = runTest {
        val statusToServe = AtomicInteger(200)
        val server = HttpServer.create(InetSocketAddress("127.0.0.1", 0), 0)
        server.createContext("/v1/affiliate/offer") { exchange ->
            if (statusToServe.get() == 200) {
                val jsonBody = """{"country_code":"GB","network":"amazon","title":"Arsenal Home Shirt","subtitle":"Official store","cta":"Buy Kit","destination_url":"https://shop.example/arsenal","image_url":"","disclosure":"Partner link.","is_sponsored":true}""".toByteArray()
                exchange.responseHeaders.add("Content-Type", "application/json")
                exchange.sendResponseHeaders(200, jsonBody.size.toLong())
                exchange.responseBody.use { it.write(jsonBody) }
            } else {
                exchange.sendResponseHeaders(500, -1)
            }
        }
        server.start()
        val client = buildClient()
        try {
            val repo = AffiliateOfferRepositoryImpl(client, apiBaseUrl = "http://127.0.0.1:${server.address.port}")
            val live = repo.getOffer(countryCode = "GB", club = "Arsenal", optOut = false)
            assertEquals("amazon", live.network)
            assertEquals("Buy Kit", live.cta)
            assertEquals("https://shop.example/arsenal", live.destinationUrl)

            statusToServe.set(500)
            val fallback = repo.getOffer(countryCode = "DE", club = "Bayern", optOut = false)
            assertTrue(fallback.destinationUrl.contains("amazon.de"))
            assertTrue(fallback.disclosure.contains("Amazon"))
        } finally {
            client.close()
            server.stop(0)
        }
    }

    @Test
    fun matchPollRepository_usesSwrFreshCacheAndReturnsNullOnPostFailure() = runTest {
        val getCalls = AtomicInteger(0)
        val server = HttpServer.create(InetSocketAddress("127.0.0.1", 0), 0)
        server.createContext("/v1/matches/99/poll") { exchange ->
            if (exchange.requestMethod == "GET") {
                getCalls.incrementAndGet()
                val raw = """{"match_id":99,"home_votes":5,"draw_votes":2,"away_votes":3,"total_votes":10,"home_pct":50.0,"draw_pct":20.0,"away_pct":30.0}""".toByteArray()
                exchange.responseHeaders.add("Content-Type", "application/json")
                exchange.sendResponseHeaders(200, raw.size.toLong())
                exchange.responseBody.use { it.write(raw) }
            } else {
                exchange.sendResponseHeaders(500, -1)
            }
        }
        server.start()
        val client = buildClient()
        try {
            val repo = MatchPollRepositoryImpl(
                client = client,
                apiBaseUrl = "http://127.0.0.1:${server.address.port}",
            )
            repo.getMatchPoll(99L, deviceId = "hash123")
            repo.getMatchPoll(99L, deviceId = "hash123")
            assertEquals(1, getCalls.get())
            val failVote = repo.voteMatchOutcome(99L, "home", deviceId = "hash123")
            assertNull(failVote)
        } finally {
            client.close()
            server.stop(0)
        }
    }

    @Test
    fun pitchHelpers_resolveTeamColorRatingPillsAndTapTargets() {
        val homeCol = androidx.compose.ui.graphics.Color(0xFFDFFF00)
        val awayCol = androidx.compose.ui.graphics.Color(0xFF38BDF8)
        val awayShotInHomeHalf = PitchPlay("1", "12'", 1, "Shot", "Shot", "Shot", teamName = "Chelsea", xPercent = 20f, yPercent = 50f)
        assertEquals(awayCol, resolvePlayTeamColor(awayShotInHomeHalf, "Arsenal", "Chelsea", homeCol, awayCol, 20f))

        val highRating = resolveRatingColors(8.4)
        val midRating = resolveRatingColors(7.3)
        assertFalse(highRating.first == midRating.first)

        val shot = ShotEventDto(id = "s1", x = 80.0, y = 50.0)
        assertEquals(shot, findClosestShot(listOf(shot), 805f, 505f, 1000f, 1000f, 48f))
        assertNull(findClosestShot(listOf(shot), 100f, 100f, 1000f, 1000f, 48f))

        val node = PassNodeDto(id = "n1", name = "Bukayo Saka", x = 70.0, y = 30.0)
        assertEquals(node, findClosestPassNode(listOf(node), 700f, 305f, 1000f, 1000f, 48f))
    }
}
