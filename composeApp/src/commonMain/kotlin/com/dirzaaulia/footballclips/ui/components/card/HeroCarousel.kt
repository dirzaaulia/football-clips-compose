package com.dirzaaulia.footballclips.ui.components.card

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.PagerState
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.dirzaaulia.footballclips.data.model.HighlightUiItem
import com.dirzaaulia.footballclips.data.model.uniqueId
import com.dirzaaulia.footballclips.util.isWasmTarget
import kotlinx.coroutines.delay

@Composable
fun HeroCarousel(
    items: List<HighlightUiItem>,
    isAdsRemoved: Boolean,
    onVideoClick: (HighlightUiItem) -> Unit,
    modifier: Modifier = Modifier,
    isCinematic: Boolean = false,
    isLandscape: Boolean = false,
    isSpoilerFreeMode: Boolean = false,
    revealedItemIds: Set<String> = emptySet(),
    onRevealItem: ((String) -> Unit)? = null,
) {
    if (items.isEmpty()) return

    val isWasmWeb = isWasmTarget
    val carouselPages = remember(items, isAdsRemoved, isWasmWeb, isSpoilerFreeMode) {
        arrangeExcitementCarouselPages(items, isAdsRemoved, isWasmWeb, isSpoilerFreeMode)
    }

    if (carouselPages.isEmpty()) return

    val pagerState = rememberPagerState(pageCount = { carouselPages.size })

    LaunchedEffect(pagerState, carouselPages.size) {
        if (carouselPages.size > 1) {
            while (true) {
                delay(5000L)
                val nextPage = (pagerState.currentPage + 1) % carouselPages.size
                pagerState.animateScrollToPage(nextPage)
            }
        }
    }

    Column(
        modifier = modifier.fillMaxWidth(),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        if (isWasmWeb && !isAdsRemoved) {
            HeroWasmDualPane(
                carouselPages = carouselPages,
                isCinematic = isCinematic,
                isSpoilerFreeMode = isSpoilerFreeMode,
                revealedItemIds = revealedItemIds,
                onVideoClick = onVideoClick,
            )
        } else {
            HeroCarouselPagerContent(
                pagerState = pagerState,
                carouselPages = carouselPages,
                isCinematic = isCinematic,
                isLandscape = isLandscape,
                isSpoilerFreeMode = isSpoilerFreeMode,
                revealedItemIds = revealedItemIds,
                onVideoClick = onVideoClick,
            )

            if (carouselPages.size > 1) {
                Spacer(Modifier.height(if (isLandscape) 4.dp else 10.dp))
                HeroCarouselIndicators(
                    pagerState = pagerState,
                    pageCount = carouselPages.size,
                    isLandscape = isLandscape,
                )
            }
        }
    }
}

@Composable
private fun HeroWasmDualPane(
    carouselPages: List<Pair<HighlightUiItem, String>>,
    isCinematic: Boolean,
    isSpoilerFreeMode: Boolean,
    revealedItemIds: Set<String>,
    onVideoClick: (HighlightUiItem) -> Unit,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        val (featuredItem, featuredTag) = carouselPages.firstOrNull() ?: return@Row
        Box(modifier = Modifier.weight(0.6f)) {
            HeroCard(
                item = featuredItem,
                onClick = { onVideoClick(featuredItem) },
                isCinematic = isCinematic,
                isLandscape = false,
                isSpoilerFree = isSpoilerFreeMode,
                isRevealed = revealedItemIds.contains(featuredItem.uniqueId),
                onRevealClick = { onVideoClick(featuredItem) },
                excitementTag = featuredTag.ifEmpty { null },
                modifier = Modifier.fillMaxWidth(),
            )
        }
        Box(modifier = Modifier.weight(0.4f).fillMaxHeight()) {
            HeroAdCard(
                isCinematic = isCinematic,
                isLandscape = false,
                modifier = Modifier.fillMaxSize(),
            )
        }
    }
}

@Composable
private fun HeroCarouselPagerContent(
    pagerState: PagerState,
    carouselPages: List<Pair<HighlightUiItem, String>>,
    isCinematic: Boolean,
    isLandscape: Boolean,
    isSpoilerFreeMode: Boolean,
    revealedItemIds: Set<String>,
    onVideoClick: (HighlightUiItem) -> Unit,
) {
    HorizontalPager(
        state = pagerState,
        modifier = Modifier.fillMaxWidth(),
        pageSpacing = 16.dp,
    ) { page ->
        val (pageItem, excitementTag) = carouselPages[page]
        when (pageItem) {
            is HighlightUiItem.BannerAd -> {
                HeroAdCard(
                    isCinematic = isCinematic,
                    isLandscape = isLandscape,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
            else -> {
                HeroCard(
                    item = pageItem,
                    onClick = { onVideoClick(pageItem) },
                    isCinematic = isCinematic,
                    isLandscape = isLandscape,
                    isSpoilerFree = isSpoilerFreeMode,
                    isRevealed = revealedItemIds.contains(pageItem.uniqueId),
                    onRevealClick = { onVideoClick(pageItem) },
                    excitementTag = excitementTag.ifEmpty { null },
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        }
    }
}
