package com.dirzaaulia.footballclips

import android.content.Intent
import android.net.Uri

/** Resolves the match id carried by a deep link, web link or notification tap. */
internal object DeepLinkMatchIdParser {

    private const val WEB_HOST = "fc.dirzaaulia.com"
    private const val MATCH_PATH = "/match"

    fun parse(intent: Intent?): String? {
        val fromLink = matchIdFromLink(intent?.data)
        // Support background FCM notifications clicked from Android system tray
        val extraMatchId = intent?.getStringExtra("match_id") ?: intent?.getStringExtra("EXTRA_MATCH_ID")
        val fromUrlExtra = intent?.getStringExtra("url")?.let(::matchIdFromUrl)
        return fromLink
            ?: extraMatchId?.takeIf { it.isNotBlank() }
            ?: fromUrlExtra?.takeIf { it.isNotBlank() }
    }

    private fun matchIdFromLink(uri: Uri?): String? {
        if (uri == null || !(isWebMatchLink(uri) || isAppMatchLink(uri))) return null
        return uri.getQueryParameter("id")?.takeIf { it.isNotBlank() }
            ?: uri.lastPathSegment?.takeIf { it != "match" }
    }

    private fun isWebMatchLink(uri: Uri): Boolean = uri.scheme == "https" && uri.host == WEB_HOST && uri.path?.startsWith(MATCH_PATH) == true

    private fun isAppMatchLink(uri: Uri): Boolean = uri.scheme == "drzfc" && (uri.host == "match" || uri.path?.startsWith(MATCH_PATH) == true)

    private fun matchIdFromUrl(url: String): String? {
        if (url.isBlank()) return null
        val uri = Uri.parse(url)
        val path = uri.path.orEmpty()
        return when {
            path.startsWith("$MATCH_PATH/") -> path.removePrefix("$MATCH_PATH/").substringBefore('/')
            path == MATCH_PATH -> uri.getQueryParameter("id").orEmpty()
            else -> null
        }
    }
}
