package com.dirzaaulia.footballclips.data.analytics

import com.dirzaaulia.footballclips.data.admob.ConsentController
import com.dirzaaulia.footballclips.data.constants.DatabaseConstants
import com.dirzaaulia.footballclips.util.AppBuildConfigHolder
import com.dirzaaulia.footballclips.util.isProductionBuild
import io.ktor.client.HttpClient
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.http.ContentType
import io.ktor.http.contentType
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlin.random.Random

class AppAnalyticsImpl(
    private val client: HttpClient,
    private val scope: CoroutineScope = CoroutineScope(SupervisorJob() + Dispatchers.Default),
    private val apiBaseUrl: String = DatabaseConstants.API_GATEWAY_URL,
    private val canCollectAnalytics: () -> Boolean = { ConsentController.canRequestAds.value },
    private val isTelemetryEnabledBuild: () -> Boolean = { isProductionBuild },
    private val platformSink: PlatformAnalyticsSink = PlatformAnalyticsSink.NoOp,
) : AppAnalytics {

    private var cachedDeviceId: String? = null
    private val eventsEndpoint = "${apiBaseUrl.trimEnd('/')}/v1/analytics/events"
    private val sessionId: String = buildSessionId()

    override fun setDeviceId(id: String) {
        cachedDeviceId = id
    }

    override fun trackEvent(
        name: String,
        properties: Map<String, String>,
        userId: String?,
    ) {
        if (!isTelemetryEnabledBuild() || !canCollectAnalytics()) return
        val fullProps = properties.toMutableMap().apply { put("session_id", sessionId) }
        platformSink.logEvent(name, fullProps)
        scope.launch {
            try {
                val jsonProps = fullProps.mapValues { (_, value) -> JsonPrimitive(value) }
                val dto = AnalyticsEventDto(
                    eventName = name,
                    userId = userId,
                    deviceId = cachedDeviceId,
                    platform = "android",
                    payload = JsonObject(jsonProps),
                )
                client.post(eventsEndpoint) {
                    contentType(ContentType.Application.Json)
                    setBody(dto)
                }
            } catch (e: CancellationException) {
                throw e
            } catch (_: Exception) {
            }
        }
    }

    override fun trackScreenView(screenName: String, tab: String?) {
        val props = buildMap {
            put("screen_name", screenName)
            tab?.let { put("tab", it) }
        }
        trackEvent(name = "screen_view", properties = props)
    }

    override fun trackMatchClick(matchId: String, matchTitle: String, competitionName: String?) {
        val props = buildMap {
            put("match_id", matchId)
            put("match_title", matchTitle)
            competitionName?.let { put("competition", it) }
        }
        trackEvent(name = "match_click", properties = props)
    }

    override fun trackVideoPlay(videoId: String, matchTitle: String, duration: Long?) {
        val props = buildMap {
            put("video_id", videoId)
            put("match_title", matchTitle)
            duration?.let { put("duration_sec", it.toString()) }
        }
        trackEvent(name = "video_play", properties = props)
    }

    override fun trackWatchOnYouTube(videoId: String, matchTitle: String?) {
        val props = buildMap {
            put("video_id", videoId)
            matchTitle?.let { put("match_title", it) }
        }
        trackEvent(name = "watch_on_youtube", properties = props)
    }

    override fun trackCompetitionFilter(competitionId: String, competitionName: String) {
        trackEvent(
            name = "competition_filter",
            properties = mapOf("competition_id" to competitionId, "competition_name" to competitionName),
        )
    }

    override fun trackClubFavorite(clubId: String, clubName: String, action: String) {
        trackEvent(
            name = "club_favorite",
            properties = mapOf("club_id" to clubId, "club_name" to clubName, "action" to action),
        )
    }

    override fun trackTabSwitch(tabName: String) {
        trackEvent(name = "tab_switch", properties = mapOf("tab_name" to tabName))
    }

    override fun trackSessionStart(appVersion: String?) {
        val resolved = appVersion?.takeIf { it.isNotBlank() } ?: AppBuildConfigHolder.current.versionName
        trackEvent(name = "session_start", properties = mapOf("app_version" to resolved))
    }

    override fun trackDateFilter(date: String) {
        trackEvent(name = "date_filter", properties = mapOf("date" to date))
    }

    override fun trackSignIn(userId: String?, email: String?) {
        val props = mapOf("has_email" to (!email.isNullOrBlank()).toString())
        trackEvent(name = "sign_in", properties = props, userId = userId)
    }

    override fun trackSignOut(userId: String?) {
        trackEvent(name = "sign_out", userId = userId)
    }

    override fun trackPaywallView(source: String) {
        trackEvent(name = "paywall_view", properties = mapOf("source" to source))
    }

    override fun trackPaywallOfferingsLoaded(packageCount: Int, productId: String, price: String) {
        trackEvent(
            name = "paywall_offerings_loaded",
            properties = mapOf(
                "package_count" to packageCount.toString(),
                "product_id" to productId,
                "price" to price,
            ),
        )
    }

    override fun trackPaywallOfferingsFailed(errorCode: String, errorMessage: String) {
        trackEvent(
            name = "paywall_offerings_failed",
            properties = mapOf("error_code" to errorCode, "error_message" to errorMessage.take(200)),
        )
    }

    override fun trackPurchaseAttempt(productId: String, price: String?, isSignedIn: Boolean) {
        val props = buildMap {
            put("product_id", productId)
            put("is_signed_in", isSignedIn.toString())
            price?.let { put("price", it) }
        }
        trackEvent(name = "purchase_attempted", properties = props)
    }

    override fun trackPurchaseSuccess(productId: String, isSignedIn: Boolean) {
        trackEvent(
            name = "purchase_completed",
            properties = mapOf("product_id" to productId, "is_signed_in" to isSignedIn.toString()),
        )
    }

    override fun trackPurchaseCancelled(productId: String) {
        trackEvent(name = "purchase_cancelled", properties = mapOf("product_id" to productId))
    }

    override fun trackPurchaseFailed(productId: String, errorCode: String, errorMessage: String) {
        trackEvent(
            name = "purchase_failed",
            properties = mapOf(
                "product_id" to productId,
                "error_code" to errorCode,
                "error_message" to errorMessage.take(200),
            ),
        )
    }

    override fun trackRestoreAttempt() {
        trackEvent(name = "restore_attempted")
    }

    override fun trackRestoreResult(restored: Boolean, errorMessage: String?) {
        val props = buildMap {
            put("restored", restored.toString())
            errorMessage?.let { put("error_message", it.take(200)) }
        }
        trackEvent(name = "restore_result", properties = props)
    }

    override fun trackHighlightReported(matchId: Long, videoId: String, reason: String) {
        trackEvent(
            name = "highlight_reported",
            properties = mapOf(
                "match_id" to matchId.toString(),
                "video_id" to videoId,
                "reason" to reason,
            ),
        )
    }

    override fun trackClubFollow(clubName: String, followed: Boolean) {
        trackEvent(
            name = if (followed) "club_follow" else "club_unfollow",
            properties = mapOf("club_name" to clubName),
        )
    }

    override fun trackMatchView(matchId: String, home: String, away: String) {
        trackEvent(
            name = "match_view",
            properties = mapOf("match_id" to matchId, "home" to home, "away" to away),
        )
    }

    private fun buildSessionId(): String {
        val alphabet = "abcdefghijklmnopqrstuvwxyz0123456789"
        val suffix = CharArray(10) { alphabet[Random.nextInt(alphabet.length)] }.concatToString()
        return "and_$suffix"
    }
}
