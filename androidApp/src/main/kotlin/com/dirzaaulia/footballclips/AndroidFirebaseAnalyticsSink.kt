package com.dirzaaulia.footballclips

import android.content.Context
import android.os.Bundle
import com.dirzaaulia.footballclips.data.analytics.PlatformAnalyticsSink
import com.google.firebase.analytics.FirebaseAnalytics
import org.koin.dsl.module

private const val MAX_EVENT_NAME_LEN = 40
private const val MAX_PARAM_VALUE_LEN = 100
private const val MAX_PARAMS_PER_EVENT = 25
private val SANITIZE_REGEX = Regex("[^a-zA-Z0-9_]")

internal class AndroidFirebaseAnalyticsSink(
    context: Context,
) : PlatformAnalyticsSink {

    private val firebaseAnalytics = FirebaseAnalytics.getInstance(context.applicationContext)

    override fun logEvent(name: String, properties: Map<String, String>) {
        runCatching {
            if (name == "screen_view") {
                val screenName = properties["screen_name"] ?: "unknown"
                val bundle = Bundle().apply {
                    putString(FirebaseAnalytics.Param.SCREEN_NAME, screenName.take(MAX_PARAM_VALUE_LEN))
                    putString(FirebaseAnalytics.Param.SCREEN_CLASS, "MainActivity")
                    properties["tab"]?.let { putString("tab", it.take(MAX_PARAM_VALUE_LEN)) }
                }
                firebaseAnalytics.logEvent(FirebaseAnalytics.Event.SCREEN_VIEW, bundle)
                return@runCatching
            }
            val safeEventName = sanitizeKey(name)
            val bundle = Bundle().apply {
                properties.entries.take(MAX_PARAMS_PER_EVENT).forEach { (key, value) ->
                    putString(sanitizeKey(key), value.take(MAX_PARAM_VALUE_LEN))
                }
            }
            firebaseAnalytics.logEvent(safeEventName, bundle)
        }
    }

    private fun sanitizeKey(raw: String): String {
        val cleaned = raw.replace(SANITIZE_REGEX, "_").trim('_')
        val prefixed = if (cleaned.isEmpty() || !cleaned[0].isLetter()) "fc_$cleaned" else cleaned
        return prefixed.take(MAX_EVENT_NAME_LEN)
    }
}

val androidAnalyticsModule = module {
    single<PlatformAnalyticsSink> { AndroidFirebaseAnalyticsSink(get()) }
}
