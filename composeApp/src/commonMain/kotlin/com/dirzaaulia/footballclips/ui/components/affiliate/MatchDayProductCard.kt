package com.dirzaaulia.footballclips.ui.components.affiliate

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.OpenInNew
import androidx.compose.material.icons.filled.ShoppingBag
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import com.dirzaaulia.footballclips.data.affiliate.AffiliateConfiguration
import com.dirzaaulia.footballclips.data.affiliate.AmazonUrlBuilder
import com.dirzaaulia.footballclips.ui.theme.LocalThemeIsDark
import com.dirzaaulia.footballclips.ui.theme.VoltLime
import com.dirzaaulia.footballclips.ui.theme.VoltLimeDarkText
import com.dirzaaulia.footballclips.util.toProxyUrl

@Composable
fun MatchDayProductCard(
    teamName: String,
    crestUrl: String?,
    modifier: Modifier = Modifier,
) {
    val uriHandler = LocalUriHandler.current
    val jerseyPhotoUrl = AffiliateConfiguration.resolveClubJerseyImageUrl(teamName, crestUrl)
    val affiliateUrl = AmazonUrlBuilder.buildClubMerchandiseUrl(teamName)

    Card(
        onClick = { uriHandler.openUri(affiliateUrl) },
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.surfaceContainer,
        ),
        border = BorderStroke(
            width = 1.dp,
            color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f),
        ),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(10.dp),
        ) {
            ProductImageBanner(
                photoUrl = jerseyPhotoUrl,
                crestUrl = crestUrl,
                teamName = teamName,
            )
            Spacer(modifier = Modifier.height(8.dp))
            ProductInfoBlock(teamName = teamName)
            Spacer(modifier = Modifier.height(8.dp))
            ProductShopButton(onClick = { uriHandler.openUri(affiliateUrl) })
        }
    }
}

@Composable
private fun ProductImageBanner(
    photoUrl: String,
    crestUrl: String?,
    teamName: String,
) {
    val isDark = LocalThemeIsDark.current
    val kit = remember(teamName) { resolveClubKitColors(teamName) }
    var imageFailed by remember(photoUrl, crestUrl) { mutableStateOf(false) }
    Box(
        modifier = Modifier.fillMaxWidth().height(126.dp).clip(RoundedCornerShape(14.dp)),
        contentAlignment = Alignment.Center,
    ) {
        StadiumGlowBackdrop(kit = kit, isDark = isDark, modifier = Modifier.matchParentSize())
        ClubJerseyArtwork(clubName = teamName, tiltDegrees = -5f, modifier = Modifier.size(92.dp))
        KitSeasonBadge(modifier = Modifier.align(Alignment.TopStart).padding(8.dp))
        ProductBannerArtwork(photoUrl, crestUrl, teamName, imageFailed) { imageFailed = true }
        if (!crestUrl.isNullOrBlank() && photoUrl != crestUrl) {
            ProductCornerCrest(crestUrl, modifier = Modifier.align(Alignment.TopEnd).padding(6.dp).size(24.dp))
        }
    }
}

@Composable
private fun KitSeasonBadge(modifier: Modifier = Modifier) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(999.dp),
        color = MaterialTheme.colorScheme.surface.copy(alpha = 0.85f),
    ) {
        Text(
            text = "26/27 KIT",
            fontSize = 11.sp,
            fontWeight = FontWeight.ExtraBold,
            color = MaterialTheme.colorScheme.onSurface,
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp),
        )
    }
}

@Composable
private fun ProductBannerArtwork(
    photoUrl: String,
    crestUrl: String?,
    teamName: String,
    imageFailed: Boolean,
    onError: () -> Unit,
) {
    if (!imageFailed && photoUrl.isNotBlank() && photoUrl != crestUrl) {
        AsyncImage(
            model = photoUrl.toProxyUrl(),
            contentDescription = "$teamName Official Jersey",
            modifier = Modifier.fillMaxWidth().height(115.dp),
            contentScale = ContentScale.Fit,
            onError = { onError() },
        )
    } else if (!imageFailed && !crestUrl.isNullOrBlank()) {
        AsyncImage(
            model = crestUrl.toProxyUrl(),
            contentDescription = "$teamName Crest",
            modifier = Modifier.size(56.dp),
            contentScale = ContentScale.Fit,
            onError = { onError() },
        )
    }
}

@Composable
private fun ProductCornerCrest(crestUrl: String, modifier: Modifier = Modifier) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(6.dp),
        color = MaterialTheme.colorScheme.surface.copy(alpha = 0.9f),
    ) {
        AsyncImage(
            model = crestUrl.toProxyUrl(),
            contentDescription = null,
            modifier = Modifier.padding(3.dp),
            contentScale = ContentScale.Fit,
        )
    }
}

@Composable
private fun ProductInfoBlock(teamName: String) {
    Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
        Text(
            text = "$teamName Official Jersey",
            style = MaterialTheme.typography.labelMedium,
            fontWeight = FontWeight.Bold,
            maxLines = 2,
            minLines = 2,
            lineHeight = 16.sp,
            overflow = TextOverflow.Ellipsis,
            color = MaterialTheme.colorScheme.onSurface,
        )
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Icon(
                imageVector = Icons.Default.Star,
                contentDescription = null,
                modifier = Modifier.size(12.dp),
                tint = Color(0xFFFFB800),
            )
            Text(
                text = "Matchday Gear",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                fontSize = 11.sp,
            )
        }
    }
}

@Composable
private fun ProductShopButton(onClick: () -> Unit) {
    val isDark = LocalThemeIsDark.current
    val accentColor = if (isDark) VoltLime else MaterialTheme.colorScheme.primary
    val onAccentColor = if (isDark) VoltLimeDarkText else MaterialTheme.colorScheme.onPrimary
    val cc = remember {
        runCatching { com.dirzaaulia.footballclips.util.getDeviceCountryCode() }.getOrNull()?.uppercase() ?: "US"
    }
    val shopName = when {
        AffiliateConfiguration.isIndonesia(cc) -> "Shop Shopee"
        AffiliateConfiguration.resolveSeaShopeeDomain(cc) != null -> "Shop Shopee"
        else -> "Shop Amazon"
    }
    Button(
        onClick = onClick,
        modifier = Modifier.fillMaxWidth().minimumInteractiveComponentSize(),
        shape = RoundedCornerShape(999.dp),
        colors = ButtonDefaults.buttonColors(containerColor = accentColor, contentColor = onAccentColor),
        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
            Icon(imageVector = Icons.Default.ShoppingBag, contentDescription = null, modifier = Modifier.size(14.dp))
            Text(text = shopName, fontSize = 12.sp, fontWeight = FontWeight.ExtraBold, maxLines = 1, softWrap = false, overflow = TextOverflow.Ellipsis)
            Icon(imageVector = Icons.AutoMirrored.Filled.OpenInNew, contentDescription = null, modifier = Modifier.size(12.dp))
        }
    }
}
