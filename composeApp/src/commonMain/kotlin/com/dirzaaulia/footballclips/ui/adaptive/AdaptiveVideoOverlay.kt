package com.dirzaaulia.footballclips.ui.adaptive

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.spring
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.statusBars
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.dirzaaulia.footballclips.data.model.HighlightUiItem
import com.dirzaaulia.footballclips.ui.components.player.FloatingMiniPlayer
import com.dirzaaulia.footballclips.ui.components.player.VideoPlayerSheet
import com.dirzaaulia.footballclips.ui.home.HomeState
import com.dirzaaulia.footballclips.ui.home.HomeViewModel
import com.dirzaaulia.footballclips.ui.home.selectVideo
import com.dirzaaulia.footballclips.ui.score.FixturesViewModel
import com.dirzaaulia.footballclips.ui.score.ScoreState
import com.dirzaaulia.footballclips.util.extractVideoId
import kotlin.math.roundToInt
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun BoxScope.AdaptiveVideoOverlay(
    videoState: MobileVideoPlayerState,
    homeViewModel: HomeViewModel,
    fixturesViewModel: FixturesViewModel,
    isLandscape: Boolean,
    bottomPadding: Dp,
    onUpgradeToPro: () -> Unit = {},
) {
    val selectedItem = videoState.selectedItem
    if (!videoState.showVideoPlayer || selectedItem == null) return
    val isSpoilerFreeMode by fixturesViewModel.isSpoilerFreeMode.collectAsStateWithLifecycle()
    val isMerchandiseEnabled by homeViewModel.isMerchandiseEnabled.collectAsStateWithLifecycle()
    val html = videoState.selectedVideoHtml
    if (videoState.isMinimized && html != null) {
        extractVideoId(html)?.let { miniVideoId ->
            DraggableMiniPlayerOverlay(
                item = selectedItem,
                videoId = miniVideoId,
                isSpoilerFree = isSpoilerFreeMode,
                isLandscape = isLandscape,
                bottomPadding = bottomPadding,
                onRestore = { videoState.restore() },
                onClose = { videoState.onDismiss(false) },
            )
        }
        return
    }
    AdaptiveVideoSheetHost(
        selectedItem = selectedItem,
        videoState = videoState,
        homeViewModel = homeViewModel,
        fixturesViewModel = fixturesViewModel,
        isSpoilerFreeMode = isSpoilerFreeMode,
        isMerchandiseEnabled = isMerchandiseEnabled,
        onUpgradeToPro = onUpgradeToPro,
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun AdaptiveVideoSheetHost(
    selectedItem: HighlightUiItem,
    videoState: MobileVideoPlayerState,
    homeViewModel: HomeViewModel,
    fixturesViewModel: FixturesViewModel,
    isSpoilerFreeMode: Boolean,
    isMerchandiseEnabled: Boolean,
    onUpgradeToPro: () -> Unit,
) {
    val relatedHighlights by homeViewModel.relatedHighlights.collectAsStateWithLifecycle()
    val relatedFixturesFinished by homeViewModel.relatedFixturesFinished.collectAsStateWithLifecycle()
    val relatedFixturesUpcoming by homeViewModel.relatedFixturesUpcoming.collectAsStateWithLifecycle()
    val relatedItems = remember(selectedItem) {
        collectFallbackRelated(selectedItem, homeViewModel, fixturesViewModel)
    }
    VideoPlayerSheet(
        item = selectedItem,
        html = videoState.selectedVideoHtml,
        relatedHighlights = relatedHighlights,
        relatedFixturesFinished = relatedFixturesFinished,
        relatedFixturesUpcoming = relatedFixturesUpcoming,
        relatedItems = relatedItems,
        isSpoilerFree = isSpoilerFreeMode,
        isMerchandiseEnabled = isMerchandiseEnabled,
        onItemClick = { item ->
            homeViewModel.selectVideo(item)
            videoState.onVideoClick(item) {}
        },
        onMinimize = { videoState.minimize() },
        onUpgradeToPro = onUpgradeToPro,
        onDismiss = { isExternal -> videoState.onDismiss(isExternal) },
    )
}

@Composable
private fun DraggableMiniPlayerOverlay(
    item: HighlightUiItem?,
    videoId: String,
    isSpoilerFree: Boolean,
    isLandscape: Boolean,
    bottomPadding: Dp,
    onRestore: () -> Unit,
    onClose: () -> Unit,
) {
    val density = LocalDensity.current
    val statusTopPx = WindowInsets.statusBars.getTop(density).toFloat()
    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val playerWidth = if (maxWidth < 600.dp) minOf(280.dp, maxWidth - 24.dp) else 340.dp
        val maxWidthPx = with(density) { maxWidth.toPx() }
        val maxHeightPx = with(density) { maxHeight.toPx() }
        val edgeMarginPx = with(density) { 12.dp.toPx() }
        val topMarginPx = statusTopPx + edgeMarginPx
        val bottomMarginPx = with(density) { (if (isLandscape) 16.dp else bottomPadding + 84.dp).toPx() }
        MiniPlayerDraggableHost(
            item, videoId, isSpoilerFree, playerWidth, maxWidthPx, maxHeightPx,
            edgeMarginPx, topMarginPx, bottomMarginPx, onRestore, onClose,
        )
    }
}

@Composable
private fun MiniPlayerDraggableHost(
    item: HighlightUiItem?,
    videoId: String,
    isSpoilerFree: Boolean,
    playerWidth: Dp,
    maxWidthPx: Float,
    maxHeightPx: Float,
    edgeMarginPx: Float,
    topMarginPx: Float,
    bottomMarginPx: Float,
    onRestore: () -> Unit,
    onClose: () -> Unit,
) {
    val density = LocalDensity.current
    var measuredWidthPx by remember { mutableIntStateOf(with(density) { playerWidth.roundToPx() }) }
    var measuredHeightPx by remember { mutableIntStateOf(with(density) { 230.dp.roundToPx() }) }
    val maxX = (maxWidthPx - measuredWidthPx - edgeMarginPx).coerceAtLeast(edgeMarginPx)
    val maxY = (maxHeightPx - measuredHeightPx - bottomMarginPx).coerceAtLeast(topMarginPx)
    val offsetX = remember { Animatable(maxX) }
    val offsetY = remember { Animatable(maxY) }
    val dragModifier = rememberMiniPlayerDragModifier(offsetX, offsetY, edgeMarginPx, topMarginPx, maxX, maxY, maxWidthPx, measuredWidthPx)
    FloatingMiniPlayer(
        item = item,
        videoId = videoId,
        isSpoilerFree = isSpoilerFree,
        onRestore = onRestore,
        onClose = onClose,
        dragModifier = dragModifier,
        playerWidth = playerWidth,
        modifier = Modifier
            .offset { IntOffset(offsetX.value.coerceIn(edgeMarginPx, maxX).roundToInt(), offsetY.value.coerceIn(topMarginPx, maxY).roundToInt()) }
            .onSizeChanged { if (it.width > 0) measuredWidthPx = it.width; if (it.height > 0) measuredHeightPx = it.height },
    )
}

@Composable
private fun rememberMiniPlayerDragModifier(
    offsetX: Animatable<Float, *>,
    offsetY: Animatable<Float, *>,
    edgeMarginPx: Float,
    topMarginPx: Float,
    maxX: Float,
    maxY: Float,
    maxWidthPx: Float,
    measuredWidthPx: Int,
): Modifier {
    val scope = rememberCoroutineScope()
    return Modifier.pointerInput(maxX, maxY, edgeMarginPx, topMarginPx) {
        detectDragGestures(
            onDrag = { change, dragAmount ->
                change.consume()
                scope.launch {
                    offsetX.snapTo((offsetX.value + dragAmount.x).coerceIn(edgeMarginPx, maxX))
                    offsetY.snapTo((offsetY.value + dragAmount.y).coerceIn(topMarginPx, maxY))
                }
            },
            onDragEnd = {
                val snapX = if (offsetX.value + measuredWidthPx / 2f < maxWidthPx / 2f) edgeMarginPx else maxX
                scope.launch {
                    offsetX.animateTo(
                        targetValue = snapX,
                        animationSpec = spring(dampingRatio = 0.78f, stiffness = 420f),
                    )
                }
            },
        )
    }
}

private fun collectFallbackRelated(
    selectedItem: HighlightUiItem?,
    homeViewModel: HomeViewModel,
    fixturesViewModel: FixturesViewModel,
): List<HighlightUiItem> {
    if (selectedItem == null) return emptyList()
    val leagueName = (selectedItem as? HighlightUiItem.OracleMatch)?.match?.competitionName.orEmpty()
    val h = (homeViewModel.uiState.value as? HomeState.Success)?.items ?: emptyList()
    val s = (fixturesViewModel.uiState.value as? ScoreState.Success)?.matches ?: emptyList()
    return (h + s)
        .distinctBy {
            when (it) {
                is HighlightUiItem.OracleMatch -> it.match.id.toString()
                is HighlightUiItem.BannerAd -> it.hashCode().toString()
            }
        }
        .filter {
            it != selectedItem &&
                it is HighlightUiItem.OracleMatch &&
                it.match.competitionName == leagueName &&
                it.match.highlightVideoId != null
        }
        .take(10)
}
