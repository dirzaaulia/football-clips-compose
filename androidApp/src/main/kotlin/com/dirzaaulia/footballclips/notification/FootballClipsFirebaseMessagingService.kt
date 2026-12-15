package com.dirzaaulia.footballclips.notification

import androidx.glance.appwidget.updateAll
import com.dirzaaulia.footballclips.data.local.PreferenceManager
import com.dirzaaulia.footballclips.widget.LiveScoresGlanceWidget
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import org.koin.android.ext.android.inject

private const val PROCESSING_TIMEOUT_MS = 4_000L

class FootballClipsFirebaseMessagingService : FirebaseMessagingService() {

    private val preferenceManager: PreferenceManager by inject()
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    override fun onMessageReceived(remoteMessage: RemoteMessage) {
        super.onMessageReceived(remoteMessage)
        val data = remoteMessage.data
        val title = remoteMessage.notification?.title ?: data["title"] ?: "Football Highlights & Clips"
        val body = remoteMessage.notification?.body ?: data["body"] ?: ""
        val eventType = data["event_type"] ?: "score"
        kotlinx.coroutines.runBlocking {
            kotlinx.coroutines.withTimeoutOrNull(PROCESSING_TIMEOUT_MS) {
                processIncomingMessage(data, title, body, eventType)
            }
        }
    }

    private suspend fun processIncomingMessage(
        data: Map<String, String>,
        title: String,
        body: String,
        eventType: String,
    ) {
        val matchId = data["match_id"].orEmpty()
        val videoId = data["video_id"].orEmpty()
        val favoriteClubs = preferenceManager.favoriteClubs.first()
        if (shouldPostSystemNotification(eventType)) {
            NotificationHelper.showNotification(
                context = this,
                title = title,
                body = body,
                channelId = resolveNotificationChannel(eventType),
                matchId = matchId,
                videoId = videoId,
                eventType = eventType,
            )
        }
        if (eventType in setOf("score", "kickoff", "fulltime")) {
            runCatching { LiveScoresGlanceWidget().updateAll(applicationContext) }
        }
        maybePostGoalEvent(data, title, body, eventType, matchId, favoriteClubs)
    }

    private suspend fun shouldPostSystemNotification(eventType: String): Boolean = when (eventType) {
        "score" -> preferenceManager.notifyLiveGoals.first()
        "kickoff", "fulltime", "upcoming" -> preferenceManager.notifyKickoffWhistle.first()
        "highlight", "highlight_ready" -> preferenceManager.notifyHighlights.first()
        else -> true
    }

    private fun resolveNotificationChannel(eventType: String): String = when (eventType) {
        "highlight", "highlight_ready" -> NotificationHelper.CHANNEL_HIGHLIGHTS
        "upcoming" -> NotificationHelper.CHANNEL_REMINDERS
        else -> NotificationHelper.CHANNEL_LIVE_SCORES
    }

    private fun maybePostGoalEvent(
        data: Map<String, String>,
        title: String,
        body: String,
        eventType: String,
        matchId: String,
        favoriteClubs: Set<String>,
    ) {
        val homeId = data["home_id"].orEmpty()
        val awayId = data["away_id"].orEmpty()
        val isFavoriteClubMatch = (homeId.isNotBlank() && favoriteClubs.contains(homeId)) ||
            (awayId.isNotBlank() && favoriteClubs.contains(awayId))
        if (eventType == "score" && isFavoriteClubMatch) {
            InAppNotificationBus.postGoalEvent(
                InAppGoalEvent(
                    matchId = matchId,
                    title = title,
                    body = body,
                    homeTeam = data["home_team"].orEmpty(),
                    awayTeam = data["away_team"].orEmpty(),
                    homeId = homeId,
                    awayId = awayId,
                    score = data["score"].orEmpty(),
                    timestamp = System.currentTimeMillis(),
                ),
            )
        }
    }

    @Suppress("DEPRECATION", "OVERRIDE_DEPRECATION")
    override fun onNewToken(token: String) {
        super.onNewToken(token)
        scope.launch {
            try {
                val favoriteClubs = preferenceManager.favoriteClubs.first()
                for (cid in favoriteClubs) {
                    com.google.firebase.messaging.FirebaseMessaging.getInstance().subscribeToTopic("club_$cid")
                }
            } catch (_: Exception) {
            }
        }
    }

    override fun onDestroy() {
        scope.cancel()
        super.onDestroy()
    }
}
