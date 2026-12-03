package com.dirzaaulia.footballclips.data.analytics

fun interface PlatformAnalyticsSink {
    fun logEvent(name: String, properties: Map<String, String>)

    companion object {
        val NoOp = PlatformAnalyticsSink { _, _ -> }
    }
}
