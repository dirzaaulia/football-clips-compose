package com.dirzaaulia.footballclips.ui.shorts

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.pager.VerticalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.unit.dp
import coil3.compose.AsyncImage
import com.dirzaaulia.footballclips.domain.model.FootballShort
import com.dirzaaulia.footballclips.ui.components.ad.BannerAdItem
import com.dirzaaulia.footballclips.ui.components.ad.NativeAdStyle
import com.dirzaaulia.footballclips.ui.player.YouTubePlayerView
import com.dirzaaulia.footballclips.util.shareText

@Composable
fun ShortsRoute(
    viewModel: ShortsViewModel,
    modifier: Modifier = Modifier,
) {
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    val uriHandler = LocalUriHandler.current
    val snackbarHostState = remember { SnackbarHostState() }

    LaunchedEffect(viewModel) {
        viewModel.effects.collect { effect ->
            when (effect) {
                is ShortsUiEffect.OpenExternalYouTube -> {
                    try {
                        uriHandler.openUri(effect.url)
                    } catch (_: Throwable) {}
                }
                is ShortsUiEffect.ShowToast -> snackbarHostState.showSnackbar(effect.message)
            }
        }
    }

    Box(modifier = modifier.fillMaxSize()) {
        when (val state = uiState) {
            is ShortsUiState.Loading -> ShortsScreenShimmer(modifier = Modifier.fillMaxSize())
            is ShortsUiState.Error -> ShortsErrorContent(message = state.message, modifier = Modifier.fillMaxSize())
            is ShortsUiState.Success -> {
                ShortsPagerContent(
                    state = state,
                    onAction = viewModel::onAction,
                    onOpenYouTube = viewModel::openYouTubeOutlink,
                    modifier = Modifier.fillMaxSize(),
                )
            }
        }
        SnackbarHost(
            hostState = snackbarHostState,
            modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 84.dp),
        )
    }
}

@Composable
private fun ShortsErrorContent(
    message: String,
    modifier: Modifier = Modifier,
) {
    Box(
        modifier = modifier.fillMaxSize().background(Color.Black),
        contentAlignment = Alignment.Center,
    ) {
        Text(text = message, color = Color.White)
    }
}

@Composable
private fun ShortsPagerContent(
    state: ShortsUiState.Success,
    onAction: (ShortsUiAction) -> Unit,
    onOpenYouTube: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val initialPage = state.currentVideoIndex.coerceIn(0, (state.items.size - 1).coerceAtLeast(0))
    val pagerState = rememberPagerState(initialPage = initialPage, pageCount = { state.items.size })
    var readyVideoId by remember { mutableStateOf<String?>(null) }
    val currentVideoId = (state.items.getOrNull(pagerState.currentPage) as? ShortsFeedItem.Video)?.short?.youtubeVideoId
    LaunchedEffect(pagerState.currentPage, state.items.size) {
        onAction(ShortsUiAction.OnPageChanged(pagerState.currentPage))
        if (pagerState.currentPage >= state.items.size - 4) onAction(ShortsUiAction.LoadMore)
    }
    VerticalPager(
        state = pagerState,
        beyondViewportPageCount = 1,
        modifier = modifier.fillMaxSize().background(Color(0xFF050608)).statusBarsPadding(),
        key = { state.items[it].stableId },
    ) { page ->
        when (val item = state.items[page]) {
            is ShortsFeedItem.Video -> {
                val isCurrent = page == pagerState.currentPage
                val shouldPrewarm = (page == pagerState.currentPage + 1) && (readyVideoId == currentVideoId)
                ShortVideoPage(
                    short = item.short,
                    isCurrent = isCurrent,
                    shouldMountPlayer = isCurrent || shouldPrewarm,
                    isPlaying = isCurrent && state.isPlaying,
                    isMuted = state.isMuted,
                    onAction = onAction,
                    onReadyOrPlaying = { readyVideoId = item.short.youtubeVideoId },
                    onOpenYouTube = { onOpenYouTube(item.short.youtubeVideoId) },
                )
            }
            is ShortsFeedItem.Ad -> ShortAdPage()
        }
    }
}

@Composable
private fun ShortAdPage(modifier: Modifier = Modifier) {
    Box(modifier = modifier.fillMaxSize().background(Color(0xFF050608)), contentAlignment = Alignment.Center) {
        BannerAdItem(modifier = Modifier.fillMaxSize(), style = NativeAdStyle.SHORTS)
    }
}

@Composable
private fun ShortVideoPage(
    short: FootballShort,
    isCurrent: Boolean,
    shouldMountPlayer: Boolean,
    isPlaying: Boolean,
    isMuted: Boolean,
    onAction: (ShortsUiAction) -> Unit,
    onReadyOrPlaying: () -> Unit,
    onOpenYouTube: () -> Unit,
) {
    var isPlaybackActive by remember(short.youtubeVideoId) { mutableStateOf(false) }
    Box(modifier = Modifier.fillMaxSize().background(Color.Black)) {
        if (shouldMountPlayer) {
            YouTubePlayerView(
                videoId = short.youtubeVideoId,
                backupVideoId = null,
                regionInfo = null,
                backupRegionInfo = null,
                modifier = Modifier.fillMaxSize(),
                isPlaying = isPlaying,
                isMuted = isMuted,
                onDismiss = { if (isCurrent) isPlaybackActive = true; onReadyOrPlaying() },
                onPlaybackStarted = { isPlaybackActive = true; onReadyOrPlaying() },
                isShort = true,
                shouldAutoPlay = isCurrent,
                onAutoMuted = { onAction(ShortsUiAction.OnAutoMuted) },
            )
        }
        ShortVideoPosterCover(short.thumbnailUrl, short.title, visible = !isCurrent || !isPlaybackActive)
        ShortsOverlayControls(
            short = short,
            isPlaying = isPlaying,
            isMuted = isMuted,
            onTogglePlayPause = { onAction(ShortsUiAction.TogglePlayPause) },
            onToggleMute = { onAction(ShortsUiAction.ToggleMute) },
            onShare = { shareText(short.title, "Watch ${short.title} on Football Highlights & Clips!", "https://youtube.com/shorts/${short.youtubeVideoId}") },
            onOpenYouTube = onOpenYouTube,
        )
    }
}

@Composable
private fun ShortVideoPosterCover(
    thumbnailUrl: String,
    title: String,
    visible: Boolean,
    modifier: Modifier = Modifier,
) {
    AnimatedVisibility(
        visible = visible,
        exit = fadeOut(animationSpec = tween(220)),
        modifier = modifier.fillMaxSize(),
    ) {
        Box(modifier = Modifier.fillMaxSize().background(Color.Black)) {
            AsyncImage(
                model = thumbnailUrl,
                contentDescription = title,
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize(),
            )
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(
                        Brush.verticalGradient(
                            listOf(Color.Transparent, Color.Black.copy(alpha = 0.75f)),
                        ),
                    ),
            )
        }
    }
}
