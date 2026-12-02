package com.dirzaaulia.footballclips.ui.components.card

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.pager.PagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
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
import com.dirzaaulia.footballclips.ui.components.ad.BannerAdView
import com.dirzaaulia.footballclips.ui.components.ad.NativeAdStyle
import com.dirzaaulia.footballclips.ui.theme.VoltLime

@Composable
internal fun HeroCarouselIndicators(
    pagerState: PagerState,
    pageCount: Int,
    isLandscape: Boolean,
) {
    Row(
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        repeat(pageCount) { index ->
            val isSelected = pagerState.currentPage == index
            val activeColor = VoltLime
            val inactiveColor = Color.White.copy(alpha = 0.2f)
            val dotHeight = if (isLandscape) 4.dp else 6.dp
            val dotWidth = if (isSelected) (if (isLandscape) 14.dp else 20.dp) else (if (isLandscape) 4.dp else 6.dp)

            Box(
                modifier = Modifier
                    .height(dotHeight)
                    .width(dotWidth)
                    .clip(CircleShape)
                    .background(if (isSelected) activeColor else inactiveColor),
            )
        }
    }
}

@Composable
fun HeroAdCard(
    modifier: Modifier = Modifier,
    isCinematic: Boolean = false,
    isLandscape: Boolean = false,
) {
    val shape = RoundedCornerShape(14.dp)
    var isAdFailed by remember { mutableStateOf(false) }
    if (isAdFailed) return

    BoxWithConstraints(modifier = modifier) {
        val landscapeMode = isLandscape || (maxHeight < 300.dp && maxHeight != Dp.Infinity)
        val isFillMax = maxHeight != Dp.Infinity && maxHeight > 200.dp
        val cardMod = if (isFillMax) {
            Modifier.fillMaxSize()
        } else {
            Modifier
                .fillMaxWidth()
                .height(if (isCinematic) 360.dp else if (landscapeMode) 180.dp else 240.dp)
        }

        Card(
            modifier = cardMod,
            shape = shape,
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.35f)),
            elevation = CardDefaults.cardElevation(defaultElevation = 8.dp),
        ) {
            Box(modifier = Modifier.fillMaxSize()) {
                BannerAdView(
                    onAdLoaded = { isAdFailed = false },
                    onAdFailed = { isAdFailed = true },
                    style = if (landscapeMode) NativeAdStyle.HERO_LANDSCAPE else NativeAdStyle.HERO,
                    modifier = Modifier
                        .fillMaxSize()
                        .clip(shape),
                )
            }
        }
    }
}
