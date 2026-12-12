package com.dirzaaulia.footballclips.ui.info

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Coffee
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Language
import androidx.compose.material.icons.filled.SportsSoccer
import androidx.compose.material.icons.filled.VolunteerActivism
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.UriHandler
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.ui.components.paywall.TipJarPackageOption
import com.dirzaaulia.footballclips.ui.components.paywall.extractTipJarPackages
import com.dirzaaulia.footballclips.ui.theme.AppBrand

@Composable
internal fun WasmHeroBanner() {
    val iconTint = MaterialTheme.colorScheme.primary
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.4f)),
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .background(Brush.horizontalGradient(listOf(iconTint.copy(alpha = 0.12f), MaterialTheme.colorScheme.surface)))
                .padding(28.dp),
        ) {
            WasmHeroBannerRow(iconTint = iconTint)
        }
    }
}

@Composable
private fun WasmHeroBannerRow(iconTint: androidx.compose.ui.graphics.Color) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
        modifier = Modifier.fillMaxWidth(),
    ) {
        WasmHeroBannerTextColumn(iconTint = iconTint, modifier = Modifier.weight(1f))
        Spacer(Modifier.width(32.dp))
        Surface(
            color = iconTint.copy(alpha = 0.2f),
            shape = RoundedCornerShape(16.dp),
            border = BorderStroke(1.dp, iconTint.copy(alpha = 0.4f)),
            modifier = Modifier.size(64.dp),
        ) {
            Box(contentAlignment = Alignment.Center) {
                Icon(imageVector = Icons.Default.Info, contentDescription = null, tint = iconTint, modifier = Modifier.size(36.dp))
            }
        }
    }
}

@Composable
private fun WasmHeroBannerTextColumn(
    iconTint: androidx.compose.ui.graphics.Color,
    modifier: Modifier = Modifier,
) {
    Column(modifier = modifier) {
        Surface(
            color = iconTint.copy(alpha = 0.15f),
            shape = CircleShape,
            border = BorderStroke(1.dp, iconTint.copy(alpha = 0.4f)),
        ) {
            Text(
                text = "KNOWLEDGE HUB",
                style = MaterialTheme.typography.labelSmall,
                fontWeight = FontWeight.Black,
                color = iconTint,
                modifier = Modifier.padding(horizontal = 12.dp, vertical = 5.dp),
                letterSpacing = 1.5.sp,
            )
        }
        Spacer(Modifier.height(12.dp))
        Text(
            text = "Football Highlights & Clips - Info & Resources",
            style = MaterialTheme.typography.headlineMedium,
            fontWeight = FontWeight.Black,
            color = MaterialTheme.colorScheme.onSurface,
        )
        Spacer(Modifier.height(6.dp))
        Text(
            text = "Learn about our verified data sources, cross-platform entitlement syncing, and privacy standards.",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}

@Composable
internal fun SupportDeveloperCard(
    initialExpanded: Boolean = true,
    uriHandler: UriHandler,
    offerings: Any? = null,
    onPurchaseTip: (Any) -> Unit = {},
    modifier: Modifier = Modifier,
) {
    val tipPackages = extractTipJarPackages(offerings)
    CollapsibleInfoCard(
        title = "Support Developer (Tip Jar)",
        icon = Icons.Default.Favorite,
        initialExpanded = initialExpanded,
        modifier = modifier,
    ) {
        SupportDeveloperContent(
            uriHandler = uriHandler,
            tipPackages = tipPackages,
            onPurchaseTip = onPurchaseTip,
        )
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun SupportDeveloperContent(
    uriHandler: UriHandler,
    tipPackages: List<TipJarPackageOption>,
    onPurchaseTip: (Any) -> Unit,
) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = Modifier.fillMaxWidth(),
    ) {
        Text(
            text = "Support independent ${AppBrand.FULL_NAME} development via Google Play Tip Jar or visit our official website:",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            textAlign = TextAlign.Center,
        )
        Spacer(Modifier.height(14.dp))
        FlowRow(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(12.dp, Alignment.CenterHorizontally),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            tipPackages.forEach { tip ->
                ExpressiveSupportCard(
                    title = "${tip.title} (${tip.price})",
                    subtitle = tip.subtitle,
                    icon = tipJarIconFor(tip.productId),
                    onClick = { onPurchaseTip(tip.rcPackage) },
                    modifier = Modifier.widthIn(min = 220.dp),
                )
            }
            ExpressiveSupportCard(
                title = "Official Website",
                subtitle = "fc.dirzaaulia.com",
                icon = Icons.Default.Language,
                onClick = { uriHandler.openUri("https://fc.dirzaaulia.com") },
                modifier = Modifier.widthIn(min = 220.dp),
            )
        }
    }
}

private fun tipJarIconFor(productId: String): ImageVector {
    val lower = productId.lowercase()
    return when {
        lower.contains("coffee") -> Icons.Default.Coffee
        lower.contains("matchday") -> Icons.Default.SportsSoccer
        else -> Icons.Default.VolunteerActivism
    }
}
