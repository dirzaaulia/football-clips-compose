package com.dirzaaulia.footballclips.ui.player

import android.content.Context
import android.util.Log
import android.view.View
import android.view.ViewGroup
import android.webkit.WebView
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.lifecycle.LifecycleOwner
import com.dirzaaulia.footballclips.ui.theme.GhostBorder
import com.dirzaaulia.footballclips.ui.theme.VoltLime
import com.pierfrancescosoffritti.androidyoutubeplayer.core.player.PlayerConstants
import com.pierfrancescosoffritti.androidyoutubeplayer.core.player.YouTubePlayer as PierYouTubePlayer
import com.pierfrancescosoffritti.androidyoutubeplayer.core.player.listeners.AbstractYouTubePlayerListener
import com.pierfrancescosoffritti.androidyoutubeplayer.core.player.listeners.FullscreenListener
import com.pierfrancescosoffritti.androidyoutubeplayer.core.player.options.IFramePlayerOptions
import com.pierfrancescosoffritti.androidyoutubeplayer.core.player.views.YouTubePlayerView as PierYouTubePlayerView

private const val YOUTUBE_MOBILE_USER_AGENT =
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36"

private const val PLAYER_LOG_TAG = "YouTubePlayerView"

internal fun createConfiguredYouTubeView(
    ctx: Context,
    isShort: Boolean,
    lifecycleOwner: LifecycleOwner,
    onFullscreenChange: (View?, (() -> Unit)?) -> Unit,
    listener: AbstractYouTubePlayerListener,
): PierYouTubePlayerView = PierYouTubePlayerView(ctx).apply {
    layoutParams = ViewGroup.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.MATCH_PARENT,
    )
    enableAutomaticInitialization = false
    if (isShort) setCustomPlayerUi(View(ctx))
    configureChildWebView(this, isShort)
    lifecycleOwner.lifecycle.addObserver(this)
    addFullscreenListener(
        object : FullscreenListener {
            override fun onEnterFullscreen(fullscreenView: View, exitFullscreen: () -> Unit) {
                onFullscreenChange(fullscreenView, exitFullscreen)
            }

            override fun onExitFullscreen() {
                onFullscreenChange(null, null)
            }
        },
    )
    val options = IFramePlayerOptions.Builder(ctx)
        .controls(if (isShort) 0 else 1)
        .rel(0)
        .ivLoadPolicy(3)
        .fullscreen(if (isShort) 0 else 1)
        .origin("https://dirzaaulia.com")
        .build()
    initialize(listener, options)
}

internal fun createYouTubeListener(
    currentVideoId: () -> String,
    currentShouldAutoPlay: () -> Boolean,
    currentIsPlaying: () -> Boolean,
    currentIsMuted: () -> Boolean,
    backupVideoId: String?,
    hasSwitchedToBackup: () -> Boolean,
    isBackupAllowed: Boolean,
    isShort: Boolean,
    onReadyPlayer: (PierYouTubePlayer) -> Unit,
    onLoadingChange: (Boolean) -> Unit,
    onStartedPlaying: () -> Unit,
    onSwitchBackup: (String) -> Unit,
    onErrorState: (PlayerErrorState) -> Unit,
): AbstractYouTubePlayerListener = object : AbstractYouTubePlayerListener() {
    override fun onReady(youTubePlayer: PierYouTubePlayer) {
        val vid = currentVideoId()
        if (isShort && !currentShouldAutoPlay()) {
            youTubePlayer.mute()
            youTubePlayer.loadVideo(vid, 0f)
        } else if (currentIsPlaying() && currentShouldAutoPlay()) {
            if (currentIsMuted()) youTubePlayer.mute() else youTubePlayer.unMute()
            youTubePlayer.loadVideo(vid, 0f)
        } else {
            if (currentIsMuted()) youTubePlayer.mute() else youTubePlayer.unMute()
            youTubePlayer.cueVideo(vid, 0f)
        }
        onReadyPlayer(youTubePlayer)
    }

    override fun onStateChange(youTubePlayer: PierYouTubePlayer, state: PlayerConstants.PlayerState) {
        Log.d(PLAYER_LOG_TAG, "onStateChange(${currentVideoId()}): $state")
        when (state) {
            PlayerConstants.PlayerState.PLAYING -> {
                onLoadingChange(false)
                if (isShort && !currentShouldAutoPlay()) {
                    youTubePlayer.pause()
                    youTubePlayer.seekTo(0f)
                } else {
                    onStartedPlaying()
                }
            }
            PlayerConstants.PlayerState.PAUSED -> onLoadingChange(false)
            PlayerConstants.PlayerState.ENDED -> if (isShort && currentShouldAutoPlay()) {
                youTubePlayer.seekTo(0f)
                youTubePlayer.play()
            }
            else -> {}
        }
    }

    override fun onError(youTubePlayer: PierYouTubePlayer, error: PlayerConstants.PlayerError) {
        Log.e(PLAYER_LOG_TAG, "onError(${currentVideoId()}): $error")
        val isEmbedErr = error == PlayerConstants.PlayerError.VIDEO_NOT_PLAYABLE_IN_EMBEDDED_PLAYER ||
            error == PlayerConstants.PlayerError.VIDEO_NOT_FOUND
        if (isEmbedErr && backupVideoId != null && !hasSwitchedToBackup() && backupVideoId != currentVideoId() && isBackupAllowed) {
            onSwitchBackup(backupVideoId)
            youTubePlayer.loadVideo(backupVideoId, 0f)
        } else if (isEmbedErr) {
            onErrorState(PlayerErrorState.NOT_EMBEDDABLE)
        } else {
            onErrorState(PlayerErrorState.USER_SIDE_ERROR)
        }
    }
}

internal fun configureChildWebView(root: View, isShort: Boolean) {
    findChildWebView(root)?.apply {
        settings.apply {
            mediaPlaybackRequiresUserGesture = false
            userAgentString = YOUTUBE_MOBILE_USER_AGENT
        }
        if (isShort) setOnTouchListener { _, _ -> true }
    }
}

internal fun findChildWebView(view: View): WebView? {
    if (view is WebView) return view
    if (view is ViewGroup) {
        for (i in 0 until view.childCount) {
            findChildWebView(view.getChildAt(i))?.let { return it }
        }
    }
    return null
}

internal fun resolvePlayerModifier(modifier: Modifier, fullscreenView: View?): Modifier {
    return if (fullscreenView != null) {
        modifier.background(Color.Black)
    } else {
        modifier
            .background(Color.Black)
            .border(
                width = 1.dp,
                brush = Brush.verticalGradient(
                    listOf(VoltLime.copy(alpha = 0.25f), GhostBorder),
                ),
                shape = RoundedCornerShape(16.dp),
            )
            .clip(RoundedCornerShape(16.dp))
    }
}
