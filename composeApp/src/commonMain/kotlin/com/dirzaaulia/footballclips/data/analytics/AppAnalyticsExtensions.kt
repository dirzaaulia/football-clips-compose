package com.dirzaaulia.footballclips.data.analytics

fun AppAnalytics.trackShortsSwipe(videoId: String, title: String, direction: String) {
    trackEvent(
        name = "shorts_swipe",
        properties = mapOf(
            "video_id" to videoId,
            "title" to title.take(120),
            "direction" to direction,
        ),
    )
}

fun AppAnalytics.trackSearchQuery(query: String, context: String) {
    trackEvent(
        name = "search_query",
        properties = mapOf(
            "query" to query.take(100),
            "context" to context,
        ),
    )
}

fun AppAnalytics.trackMatchTabSwitch(matchId: String, tabName: String) {
    trackEvent(
        name = "match_tab_switch",
        properties = mapOf(
            "match_id" to matchId,
            "tab" to tabName,
        ),
    )
}

fun AppAnalytics.trackAdEvent(action: String, placement: String, detail: String? = null) {
    val props = mutableMapOf(
        "placement" to placement,
        "format" to "native",
    )
    detail?.let { props["detail"] = it.take(150) }
    trackEvent(name = action, properties = props)
}

fun AppAnalytics.trackNonFatalError(errorType: String, message: String, source: String) {
    trackEvent(
        name = "non_fatal_error",
        properties = mapOf(
            "error_type" to errorType,
            "message" to message.take(200),
            "source" to source,
        ),
    )
}

fun AppAnalytics.trackNotificationOpened(matchId: String?, eventType: String?) {
    val props = mutableMapOf<String, String>()
    matchId?.let { props["match_id"] = it }
    eventType?.let { props["event_type"] = it }
    trackEvent(name = "notification_opened", properties = props)
}
