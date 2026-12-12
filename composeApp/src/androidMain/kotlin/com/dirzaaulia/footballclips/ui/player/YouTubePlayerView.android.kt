package com.dirzaaulia.footballclips.ui.player

import android.view.View
import androidx.compose.foundation.layout.Box
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.dirzaaulia.footballclips.domain.model.RegionRestriction
import com.dirzaaulia.footballclips.ui.home.findActivity
import com.pierfrancescosoffritti.androidyoutubeplayer.core.player.YouTubePlayer as PierYouTubePlayer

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
    val config = remember(videoId, backupVideoId, userCountry, regionInfo, backupRegionInfo) {
        resolveInitialPlaybackConfig(videoId, backupVideoId, userCountry, regionInfo, backupRegionInfo)
    }
    var currentVideoId by remember(config.initialVideoId) { mutableStateOf(config.initialVideoId) }
    var hasSwitchedToBackup by remember(config.initialVideoId) { mutableStateOf(config.initialSwitched) }
    var customFullscreenView by remember { mutableStateOf<View?>(null) }
    var exitFullscreenCallback by remember { mutableStateOf<(() -> Unit)?>(null) }
    var errorState by remember(config.initialError) { mutableStateOf(config.initialError) }
    var isLoading by remember(currentVideoId) { mutableStateOf(true) }
    var retryNonce by remember { mutableStateOf(0) }
    var activePlayer by remember(config.initialVideoId) { mutableStateOf<PierYouTubePlayer?>(null) }
    val currentShouldAutoPlay by rememberUpdatedState(shouldAutoPlay)
    val currentIsPlaying by rememberUpdatedState(isPlaying)
    val currentIsMuted by rememberUpdatedState(isMuted)

    YouTubePlayerTimeoutEffect(
        currentVideoId, isLoading, errorState, retryNonce, shouldAutoPlay,
        backupVideoId, hasSwitchedToBackup, config.isBackupAllowed, activePlayer,
        onSwitchBackup = { hasSwitchedToBackup = true; currentVideoId = it; isLoading = true },
        onTimeout = { errorState = PlayerErrorState.NETWORK_TIMEOUT; isLoading = false; onPlaybackStarted() },
    )
    YouTubePlayerControlEffects(
        isPlaying, shouldAutoPlay, isMuted, currentIsMuted, isShort,
        activePlayer, customFullscreenView, activity, onAutoMuted,
    )
    val callbacks = YouTubePlayerSurfaceCallbacks(
        currentVideoId = { currentVideoId },
        currentShouldAutoPlay = { currentShouldAutoPlay },
        currentIsPlaying = { currentIsPlaying },
        currentIsMuted = { currentIsMuted },
        hasSwitchedToBackup = { hasSwitchedToBackup },
        onFullscreenChange = { view, exit -> customFullscreenView = view; exitFullscreenCallback = exit },
        onReadyPlayer = { activePlayer = it; isLoading = false },
        onLoadingChange = { isLoading = it },
        onStartedPlaying = onPlaybackStarted,
        onSwitchBackup = { hasSwitchedToBackup = true; currentVideoId = it; isLoading = true },
        onErrorState = { errorState = it; isLoading = false; onPlaybackStarted() },
    )
    YouTubePlayerBoxContent(
        modifier = modifier,
        customFullscreenView = customFullscreenView,
        errorState = errorState,
        isLoading = isLoading,
        shouldAutoPlay = shouldAutoPlay,
        isShort = isShort,
        lifecycleOwner = lifecycleOwner,
        currentVideoId = currentVideoId,
        backupVideoId = backupVideoId,
        hasSwitchedToBackup = hasSwitchedToBackup,
        isBackupAllowed = config.isBackupAllowed,
        userCountry = userCountry,
        context = context,
        callbacks = callbacks,
        onRetry = { errorState = PlayerErrorState.NONE; isLoading = true; retryNonce++; activePlayer?.loadVideo(currentVideoId, 0f) },
        onExitFullscreen = { exitFullscreenCallback?.invoke(); customFullscreenView = null; exitFullscreenCallback = null },
        onDismiss = onDismiss,
    )
}

@Composable
private fun YouTubePlayerBoxContent(
    modifier: Modifier,
    customFullscreenView: View?,
    errorState: PlayerErrorState,
    isLoading: Boolean,
    shouldAutoPlay: Boolean,
    isShort: Boolean,
    lifecycleOwner: androidx.lifecycle.LifecycleOwner,
    currentVideoId: String,
    backupVideoId: String?,
    hasSwitchedToBackup: Boolean,
    isBackupAllowed: Boolean,
    userCountry: String,
    context: android.content.Context,
    callbacks: YouTubePlayerSurfaceCallbacks,
    onRetry: () -> Unit,
    onExitFullscreen: () -> Unit,
    onDismiss: (Boolean) -> Unit,
) {
    Box(modifier = resolvePlayerModifier(modifier, customFullscreenView)) {
        if (errorState == PlayerErrorState.NONE) {
            YouTubeAndroidPlayerSurface(isShort, lifecycleOwner, backupVideoId, isBackupAllowed, callbacks)
        }
        if (isLoading && errorState == PlayerErrorState.NONE && shouldAutoPlay) PlayerLoadingOverlay()
        PlayerErrorOverlay(errorState, userCountry, currentVideoId, context, onRetry, onDismiss)
        if (hasSwitchedToBackup && errorState == PlayerErrorState.NONE) PlayerBackupPill()
        customFullscreenView?.let { FullscreenPlayerOverlay(it, onExitFullscreen) }
    }
}
