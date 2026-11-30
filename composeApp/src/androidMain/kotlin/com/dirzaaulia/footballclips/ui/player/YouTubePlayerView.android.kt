package com.dirzaaulia.footballclips.ui.player

import android.content.pm.ActivityInfo
import android.view.View
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.dirzaaulia.footballclips.domain.model.RegionRestriction
import com.dirzaaulia.footballclips.ui.home.findActivity
import com.pierfrancescosoffritti.androidyoutubeplayer.core.player.YouTubePlayer as PierYouTubePlayer
import kotlinx.coroutines.delay

@Composable
actual fun YouTubePlayerView(
    videoId: String,
    backupVideoId: String?,
    regionInfo: RegionRestriction?,
    backupRegionInfo: RegionRestriction?,
    modifier: Modifier,
    isPlaying: Boolean,
    isMuted: Boolean,
    onDismiss: (Boolean) -> Unit,
    onPlaybackStarted: () -> Unit,
    isShort: Boolean,
    shouldAutoPlay: Boolean,
    onAutoMuted: () -> Unit,
) {
    val context = LocalContext.current
    val activity = remember(context) { context.findActivity() }
    val lifecycleOwner = LocalLifecycleOwner.current
    val userCountry = remember { resolveUserCountry(context) }

    val isPrimaryAllowed = remember(videoId, userCountry) { regionInfo?.isSupportedIn(userCountry) ?: true }
    val isBackupAllowed = remember(backupVideoId, userCountry) { backupRegionInfo?.isSupportedIn(userCountry) ?: true }
    val initialVideoId = remember(videoId, backupVideoId, isPrimaryAllowed, isBackupAllowed) {
        if (!isPrimaryAllowed && isBackupAllowed && !backupVideoId.isNullOrBlank()) backupVideoId else videoId
    }
    val initialSwitched = (initialVideoId == backupVideoId && backupVideoId != videoId)
    val initialError = if (!isPrimaryAllowed && !isBackupAllowed) PlayerErrorState.REGION_BLOCKED else PlayerErrorState.NONE

    var currentVideoId by remember(initialVideoId) { mutableStateOf(initialVideoId) }
    var hasSwitchedToBackup by remember(initialVideoId) { mutableStateOf(initialSwitched) }
    var customFullscreenView by remember { mutableStateOf<View?>(null) }
    var errorState by remember(initialError) { mutableStateOf(initialError) }
    var isLoading by remember(currentVideoId) { mutableStateOf(true) }
    var hasStartedPlaying by remember(currentVideoId) { mutableStateOf(false) }
    var retryNonce by remember { mutableStateOf(0) }
    var activePlayer by remember(initialVideoId) { mutableStateOf<PierYouTubePlayer?>(null) }

    val currentShouldAutoPlay by rememberUpdatedState(shouldAutoPlay)
    val currentIsPlaying by rememberUpdatedState(isPlaying)
    val currentIsMuted by rememberUpdatedState(isMuted)

    LaunchedEffect(currentVideoId, isLoading, errorState, retryNonce, shouldAutoPlay) {
        if (shouldAutoPlay && isLoading && errorState == PlayerErrorState.NONE) {
            delay(8000)
            if (shouldAutoPlay && isLoading && errorState == PlayerErrorState.NONE) {
                if (backupVideoId != null && !hasSwitchedToBackup && backupVideoId != currentVideoId && isBackupAllowed) {
                    hasSwitchedToBackup = true
                    currentVideoId = backupVideoId
                    isLoading = true
                    activePlayer?.loadVideo(backupVideoId, 0f)
                } else {
                    errorState = PlayerErrorState.NETWORK_TIMEOUT
                    isLoading = false
                    onPlaybackStarted()
                }
            }
        }
    }

    LaunchedEffect(isShort, shouldAutoPlay, isPlaying, hasStartedPlaying, activePlayer, currentVideoId) {
        if (isShort && shouldAutoPlay && isPlaying && !hasStartedPlaying && activePlayer != null) {
            delay(700)
            if (!hasStartedPlaying && currentShouldAutoPlay && currentIsPlaying) {
                if (!currentIsMuted) {
                    activePlayer?.mute()
                    onAutoMuted()
                }
                activePlayer?.play()
            }
        }
    }

    LaunchedEffect(isPlaying, shouldAutoPlay, activePlayer) {
        val player = activePlayer ?: return@LaunchedEffect
        if (isPlaying && shouldAutoPlay) {
            if (isShort && !currentIsMuted) player.unMute()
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

    Box(modifier = resolvePlayerModifier(modifier, customFullscreenView)) {
        if (errorState == PlayerErrorState.NONE) {
            AndroidView(
                modifier = Modifier.fillMaxSize(),
                factory = { ctx ->
                    createConfiguredYouTubeView(
                        ctx = ctx,
                        isShort = isShort,
                        lifecycleOwner = lifecycleOwner,
                        onFullscreenChange = { customFullscreenView = it },
                        listener = createYouTubeListener(
                            currentVideoId = { currentVideoId },
                            currentShouldAutoPlay = { currentShouldAutoPlay },
                            currentIsPlaying = { currentIsPlaying },
                            currentIsMuted = { currentIsMuted },
                            backupVideoId = backupVideoId,
                            hasSwitchedToBackup = { hasSwitchedToBackup },
                            isBackupAllowed = isBackupAllowed,
                            isShort = isShort,
                            onReadyPlayer = { activePlayer = it; isLoading = false },
                            onLoadingChange = { isLoading = it },
                            onStartedPlaying = { hasStartedPlaying = true; onPlaybackStarted() },
                            onSwitchBackup = { next ->
                                hasSwitchedToBackup = true
                                currentVideoId = next
                                isLoading = true
                            },
                            onErrorState = { errorState = it; isLoading = false; onPlaybackStarted() },
                        ),
                    )
                },
                onRelease = { view ->
                    lifecycleOwner.lifecycle.removeObserver(view)
                    view.release()
                },
            )
        }

        if (isLoading && errorState == PlayerErrorState.NONE && shouldAutoPlay) {
            PlayerLoadingOverlay()
        }

        PlayerErrorOverlay(
            errorState = errorState,
            userCountry = userCountry,
            currentVideoId = currentVideoId,
            context = context,
            onRetry = {
                errorState = PlayerErrorState.NONE
                isLoading = true
                retryNonce++
                activePlayer?.loadVideo(currentVideoId, 0f)
            },
            onDismiss = onDismiss,
        )

        if (hasSwitchedToBackup && errorState == PlayerErrorState.NONE) PlayerBackupPill()
        customFullscreenView?.let { FullscreenPlayerOverlay(customView = it) }
    }
}
