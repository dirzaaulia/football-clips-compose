package com.dirzaaulia.footballclips.data.analytics

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject

@Serializable
data class AnalyticsEventDto(
    @SerialName("event_name")
    val eventName: String,
    @SerialName("user_id")
    val userId: String? = null,
    @SerialName("device_id")
    val deviceId: String? = null,
    @SerialName("platform")
    val platform: String = "android",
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

    fun trackSessionStart(appVersion: String? = null)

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
