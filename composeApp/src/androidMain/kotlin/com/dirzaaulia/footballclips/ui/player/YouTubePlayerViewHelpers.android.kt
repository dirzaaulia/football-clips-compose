package com.dirzaaulia.footballclips.ui.player

import android.app.Activity
import android.content.pm.ActivityInfo
import android.view.View
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.LifecycleOwner
import com.dirzaaulia.footballclips.domain.model.RegionRestriction
import com.pierfrancescosoffritti.androidyoutubeplayer.core.player.YouTubePlayer as PierYouTubePlayer
import kotlinx.coroutines.delay

internal data class InitialPlayerPlaybackConfig(
    val initialVideoId: String,
    val initialSwitched: Boolean,
    val initialError: PlayerErrorState,
    val isBackupAllowed: Boolean,
)

internal fun resolveInitialPlaybackConfig(
    videoId: String,
    backupVideoId: String?,
    userCountry: String,
    regionInfo: RegionRestriction?,
    backupRegionInfo: RegionRestriction?,
): InitialPlayerPlaybackConfig {
    val hasBackup = !backupVideoId.isNullOrBlank() && backupVideoId != videoId
    val isPrimaryAllowed = regionInfo?.isSupportedIn(userCountry) ?: true
    val isBackupAllowed = hasBackup && (backupRegionInfo?.isSupportedIn(userCountry) ?: true)
    val isPrimaryEmbeddable = regionInfo?.embeddable != false
    val isBackupEmbeddable = hasBackup && (backupRegionInfo?.embeddable != false)
    val initialVideoId = when {
        !isPrimaryAllowed && isBackupAllowed -> backupVideoId
        isPrimaryAllowed && !isPrimaryEmbeddable && isBackupAllowed && isBackupEmbeddable -> backupVideoId
        else -> videoId
    }
    val initialError = if (!isPrimaryAllowed && !isBackupAllowed) {
        PlayerErrorState.REGION_BLOCKED
    } else {
        PlayerErrorState.NONE
    }
    return InitialPlayerPlaybackConfig(
        initialVideoId = initialVideoId,
        initialSwitched = (initialVideoId == backupVideoId && hasBackup),
        initialError = initialError,
        isBackupAllowed = isBackupAllowed,
    )
}

@Composable
internal fun YouTubePlayerTimeoutEffect(
    currentVideoId: String,
    isLoading: Boolean,
    errorState: PlayerErrorState,
    retryNonce: Int,
    shouldAutoPlay: Boolean,
    backupVideoId: String?,
    hasSwitchedToBackup: Boolean,
    isBackupAllowed: Boolean,
    activePlayer: PierYouTubePlayer?,
    onSwitchBackup: (String) -> Unit,
    onTimeout: () -> Unit,
) {
    LaunchedEffect(currentVideoId, isLoading, errorState, retryNonce, shouldAutoPlay) {
        if (shouldAutoPlay && isLoading && errorState == PlayerErrorState.NONE) {
            delay(8000)
            if (shouldAutoPlay && isLoading && errorState == PlayerErrorState.NONE) {
                if (backupVideoId != null && !hasSwitchedToBackup && backupVideoId != currentVideoId && isBackupAllowed) {
                    onSwitchBackup(backupVideoId)
                    activePlayer?.loadVideo(backupVideoId, 0f)
                } else {
                    onTimeout()
                }
            }
        }
    }
}

@Composable
internal fun YouTubePlayerControlEffects(
    isPlaying: Boolean,
    shouldAutoPlay: Boolean,
    isMuted: Boolean,
    currentIsMuted: Boolean,
    isShort: Boolean,
    activePlayer: PierYouTubePlayer?,
    customFullscreenView: View?,
    activity: Activity?,
    onAutoMuted: () -> Unit,
) {
    LaunchedEffect(isPlaying, shouldAutoPlay, activePlayer) {
        val player = activePlayer ?: return@LaunchedEffect
        if (isPlaying && shouldAutoPlay) {
            if (isShort && !currentIsMuted) {
                player.mute()
                onAutoMuted()
            } else if (!currentIsMuted) {
                player.unMute()
            }
            player.play()
        } else {
            player.pause()
        }
    }
    LaunchedEffect(isMuted, activePlayer) {
        val player = activePlayer ?: return@LaunchedEffect
        if (isMuted) player.mute() else player.unMute()
    }
    DisposableEffect(customFullscreenView) {
        activity?.requestedOrientation = if (customFullscreenView != null) {
            ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
        } else {
            ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        }
        onDispose { activity?.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED }
    }
}

internal data class YouTubePlayerSurfaceCallbacks(
    val currentVideoId: () -> String,
    val currentShouldAutoPlay: () -> Boolean,
    val currentIsPlaying: () -> Boolean,
    val currentIsMuted: () -> Boolean,
    val hasSwitchedToBackup: () -> Boolean,
    val onFullscreenChange: (View?, (() -> Unit)?) -> Unit,
    val onReadyPlayer: (PierYouTubePlayer) -> Unit,
    val onLoadingChange: (Boolean) -> Unit,
    val onStartedPlaying: () -> Unit,
    val onSwitchBackup: (String) -> Unit,
    val onErrorState: (PlayerErrorState) -> Unit,
)

@Composable
internal fun YouTubeAndroidPlayerSurface(
    isShort: Boolean,
    lifecycleOwner: LifecycleOwner,
    backupVideoId: String?,
    isBackupAllowed: Boolean,
    callbacks: YouTubePlayerSurfaceCallbacks,
) {
    AndroidView(
        modifier = Modifier.fillMaxSize(),
        factory = { ctx ->
            createConfiguredYouTubeView(
                ctx = ctx,
                isShort = isShort,
                lifecycleOwner = lifecycleOwner,
                onFullscreenChange = callbacks.onFullscreenChange,
                listener = createYouTubeListener(
                    currentVideoId = callbacks.currentVideoId,
                    currentShouldAutoPlay = callbacks.currentShouldAutoPlay,
                    currentIsPlaying = callbacks.currentIsPlaying,
                    currentIsMuted = callbacks.currentIsMuted,
                    backupVideoId = backupVideoId,
                    hasSwitchedToBackup = callbacks.hasSwitchedToBackup,
                    isBackupAllowed = isBackupAllowed,
                    isShort = isShort,
                    onReadyPlayer = callbacks.onReadyPlayer,
                    onLoadingChange = callbacks.onLoadingChange,
                    onStartedPlaying = callbacks.onStartedPlaying,
                    onSwitchBackup = callbacks.onSwitchBackup,
                    onErrorState = callbacks.onErrorState,
                ),
            )
        },
        onRelease = { view ->
            lifecycleOwner.lifecycle.removeObserver(view)
            view.release()
        },
    )
}
