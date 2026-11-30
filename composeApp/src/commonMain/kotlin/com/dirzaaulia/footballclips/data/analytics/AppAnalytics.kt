package com.dirzaaulia.footballclips.data.analytics

import com.dirzaaulia.footballclips.data.constants.DatabaseConstants
import com.dirzaaulia.footballclips.util.isProductionBuild
import io.ktor.client.HttpClient
import io.ktor.client.request.header
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.http.ContentType
import io.ktor.http.contentType
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.serialization.EncodeDefault
import kotlinx.serialization.ExperimentalSerializationApi
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive

@OptIn(ExperimentalSerializationApi::class)
@Serializable
data class AnalyticsEventDto(
    @SerialName("event_name")
    val eventName: String,
    @SerialName("user_id")
    val userId: String? = null,
    @SerialName("device_id")
    val deviceId: String? = null,
    @EncodeDefault
    @SerialName("platform")
    val platform: String = "android",
    @EncodeDefault
    @SerialName("payload")
    val payload: JsonObject = JsonObject(emptyMap()),
)

interface AppAnalytics {
    fun setDeviceId(id: String)

    fun trackEvent(
        name: String,
        properties: Map<String, String> = emptyMap(),
        userId: String? = null,
    )

    fun trackScreenView(screenName: String, tab: String? = null)
    fun trackMatchClick(matchId: String, matchTitle: String, competitionName: String? = null)
    fun trackVideoPlay(videoId: String, matchTitle: String, duration: Long? = null)
    fun trackWatchOnYouTube(videoId: String, matchTitle: String? = null)
    fun trackCompetitionFilter(competitionId: String, competitionName: String)
    fun trackClubFavorite(clubId: String, clubName: String, action: String)
    fun trackTabSwitch(tabName: String)
    fun trackSessionStart(appVersion: String? = "3.0.1")
    fun trackDateFilter(date: String)

    fun trackSignIn(userId: String?, email: String?)
    fun trackSignOut(userId: String?)
    fun trackPaywallView(source: String)
    fun trackPaywallOfferingsLoaded(packageCount: Int, productId: String, price: String) {}
    fun trackPaywallOfferingsFailed(errorCode: String, errorMessage: String) {}
    fun trackPurchaseAttempt(productId: String, price: String? = null, isSignedIn: Boolean = false)
    fun trackPurchaseSuccess(productId: String, isSignedIn: Boolean = false)
    fun trackPurchaseCancelled(productId: String) {}
    fun trackPurchaseFailed(productId: String, errorCode: String, errorMessage: String) {}
    fun trackRestoreAttempt() {}
    fun trackRestoreResult(restored: Boolean, errorMessage: String? = null) {}
    fun trackHighlightReported(matchId: Long, videoId: String, reason: String) {}
    fun trackClubFollow(clubName: String, followed: Boolean)
    fun trackMatchView(matchId: String, home: String, away: String)
}

class AppAnalyticsImpl(
    private val client: HttpClient,
) : AppAnalytics {

    private val eventsEndpoint = "${DatabaseConstants.DATABASE_URL}/rest/v1/user_analytics_events"
    private val scope = CoroutineScope(Dispatchers.Default)
    private val sessionId: String = "and_" + (1..10).map { "abcdefghijklmnopqrstuvwxyz0123456789".random() }.joinToString("")
    private var currentDeviceId: String = "android_device"

    override fun setDeviceId(id: String) {
        if (id.isNotBlank()) {
            currentDeviceId = id
        }
    }

    override fun trackEvent(
        name: String,
        properties: Map<String, String>,
        userId: String?,
    ) {
        if (!isProductionBuild) return
        scope.launch {
            try {
                val fullProps = properties.toMutableMap()
                if (!fullProps.containsKey("session_id")) {
                    fullProps["session_id"] = sessionId
                }
                val jsonProps = fullProps.mapValues { (_, v) ->
                    JsonPrimitive(v) as JsonElement
                }
                val dto = AnalyticsEventDto(
                    eventName = name,
                    userId = userId,
                    deviceId = currentDeviceId,
                    platform = "android",
                    payload = JsonObject(jsonProps),
                )
                client.post(eventsEndpoint) {
                    contentType(ContentType.Application.Json)
                    header("apikey", DatabaseConstants.DATABASE_ANON_KEY)
                    header("Prefer", "return=minimal")
                    setBody(dto)
                }
            } catch (_: Exception) {
                // Defensive: analytics errors must never crash the app
            }
        }
    }

    override fun trackScreenView(screenName: String, tab: String?) {
        val props = mutableMapOf("screen_name" to screenName)
        tab?.let { props["tab"] = it }
        trackEvent(name = "screen_view", properties = props)
    }

    override fun trackMatchClick(matchId: String, matchTitle: String, competitionName: String?) {
        val props = mutableMapOf("match_id" to matchId, "match_title" to matchTitle)
        competitionName?.let { props["competition_name"] = it }
        trackEvent(name = "match_click", properties = props)
    }

    override fun trackVideoPlay(videoId: String, matchTitle: String, duration: Long?) {
        val props = mutableMapOf("video_id" to videoId, "match_title" to matchTitle)
        duration?.let { props["duration"] = it.toString() }
        trackEvent(name = "video_play", properties = props)
    }

    override fun trackWatchOnYouTube(videoId: String, matchTitle: String?) {
        val props = mutableMapOf("video_id" to videoId)
        matchTitle?.let { props["match_title"] = it }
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
        val props = mutableMapOf<String, String>()
        appVersion?.let { props["app_version"] = it }
        trackEvent(name = "session_start", properties = props)
    }

    override fun trackDateFilter(date: String) {
        trackEvent(name = "date_filter", properties = mapOf("date" to date))
    }

    override fun trackSignIn(userId: String?, email: String?) {
        val props = mutableMapOf<String, String>()
        email?.let { props["email"] = it }
        trackEvent(name = "sign_in_success", properties = props, userId = userId)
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
            properties = mapOf(
                "error_code" to errorCode,
                "error_message" to errorMessage.take(200),
            ),
        )
    }

    override fun trackPurchaseAttempt(productId: String, price: String?, isSignedIn: Boolean) {
        val props = mutableMapOf(
            "product_id" to productId,
            "is_signed_in" to isSignedIn.toString(),
        )
        price?.let { props["price"] = it }
        trackEvent(name = "purchase_attempted", properties = props)
    }

    override fun trackPurchaseSuccess(productId: String, isSignedIn: Boolean) {
        trackEvent(
            name = "purchase_completed",
            properties = mapOf(
                "product_id" to productId,
                "is_signed_in" to isSignedIn.toString(),
            ),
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
        val props = mutableMapOf("restored" to restored.toString())
        errorMessage?.let { props["error_message"] = it.take(200) }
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
            name = "favorite_club_toggle",
            properties = mapOf("club" to clubName, "action" to if (followed) "follow" else "unfollow"),
        )
    }

    override fun trackMatchView(matchId: String, home: String, away: String) {
        trackEvent(
            name = "match_view",
            properties = mapOf("match_id" to matchId, "home" to home, "away" to away),
        )
    }
}
