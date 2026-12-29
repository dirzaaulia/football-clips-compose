package com.dirzaaulia.footballclips.ui.components.ad

import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.graphics.Shape
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dirzaaulia.footballclips.data.admob.AdBlockerDetector
import com.dirzaaulia.footballclips.ui.components.common.ExpressiveLoadingIndicator
import kotlinx.coroutines.flow.MutableStateFlow
import org.koin.core.context.GlobalContext

@Composable
fun BannerAdItem(
    modifier: Modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
    style: NativeAdStyle = NativeAdStyle.MATCH,
    club: String? = null,
    competition: String? = null,
    onAdFailed: (() -> Unit)? = null,
) {
    val detector = remember { GlobalContext.getOrNull()?.runCatching { get<AdBlockerDetector>() }?.getOrNull() }
    val isAdBlocked by (detector?.isAdBlocked ?: remember { MutableStateFlow(false) }).collectAsState()
    var isLoading by remember { mutableStateOf(true) }
    var isAdFailed by remember { mutableStateOf(false) }

    BoxWithConstraints {
        val isLandscape = maxHeight < 300.dp
        val cardHeight = resolveAdHeight(style, isLandscape, maxHeight)
        Card(
            modifier = modifier.fillMaxWidth().height(cardHeight).animateContentSize(),
            shape = resolveAdShape(style),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant),
            border = resolveAdBorder(style),
            elevation = CardDefaults.cardElevation(defaultElevation = if (style == NativeAdStyle.SHORTS) 0.dp else 4.dp),
        ) {
            if (isAdBlocked || isAdFailed) {
                FirstPartyFallbackAdCard(club = club, competition = competition, modifier = Modifier.fillMaxWidth().height(cardHeight))
            } else {
                AdCardContent(
                    cardHeight = cardHeight,
                    isLoading = isLoading,
                    style = style,
                    onLoaded = { isLoading = false; isAdFailed = false },
                    onFailed = { isLoading = false; isAdFailed = true; onAdFailed?.invoke() },
                )
            }
        }
    }
}

@Composable
private fun AdCardContent(
    cardHeight: Dp,
    isLoading: Boolean,
    style: NativeAdStyle,
    onLoaded: () -> Unit,
    onFailed: () -> Unit,
) {
    Box(
        modifier = Modifier.fillMaxWidth().height(cardHeight),
        contentAlignment = Alignment.Center,
    ) {
        if (isLoading) {
            ExpressiveLoadingIndicator(
                modifier = Modifier.size(32.dp),
                strokeWidth = 3.dp,
            )
        }

        BannerAdView(
            onAdLoaded = onLoaded,
            onAdFailed = { onFailed() },
            style = style,
            modifier = Modifier
                .fillMaxWidth()
                .height(cardHeight)
                .clip(RoundedCornerShape(18.dp)),
        )
    }
}

private fun resolveAdHeight(style: NativeAdStyle, isLandscape: Boolean, maxHeight: Dp): Dp = when (style) {
    NativeAdStyle.HERO,
    NativeAdStyle.HERO_LANDSCAPE,
    -> if (isLandscape) 180.dp else 240.dp
    NativeAdStyle.MATCH -> if (isLandscape) 148.dp else 156.dp
    NativeAdStyle.HIGHLIGHT -> if (isLandscape) 210.dp else 310.dp
    NativeAdStyle.STANDINGS -> if (isLandscape) 144.dp else 152.dp
    NativeAdStyle.SHORTS -> maxHeight
}

private fun resolveAdShape(style: NativeAdStyle): Shape = when (style) {
    NativeAdStyle.MATCH -> RoundedCornerShape(14.dp)
    NativeAdStyle.STANDINGS -> RoundedCornerShape(12.dp)
    NativeAdStyle.SHORTS -> RectangleShape
    else -> RoundedCornerShape(16.dp)
}

@Composable
private fun resolveAdBorder(style: NativeAdStyle): BorderStroke? = when (style) {
    NativeAdStyle.MATCH -> BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.4f))
    NativeAdStyle.HIGHLIGHT -> BorderStroke(1.dp, Color(0xFF475569))
    NativeAdStyle.STANDINGS -> BorderStroke(1.dp, Color(0xFF334155).copy(alpha = 0.6f))
    NativeAdStyle.SHORTS -> null
    else -> BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.3f))
}
