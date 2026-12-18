package com.dirzaaulia.footballclips.ui.components.player

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import com.dirzaaulia.footballclips.domain.model.Match
import com.dirzaaulia.footballclips.domain.model.playbackTarget
import com.dirzaaulia.footballclips.ui.player.YouTubePlayerView

/** Starts on the video this viewer's country can watch, with one more open video as the fallback. */
@Composable
internal fun MatchYouTubePlayer(
    match: Match?,
    videoId: String,
    onDismiss: (Boolean) -> Unit,
    modifier: Modifier = Modifier,
) {
    val target = match?.playbackTarget(videoId)
    YouTubePlayerView(
        videoId = target?.videoId ?: videoId,
        backupVideoId = target?.backupVideoId,
        regionInfo = target?.regionInfo,
        backupRegionInfo = target?.backupRegionInfo,
        onDismiss = onDismiss,
        modifier = modifier,
    )
}
