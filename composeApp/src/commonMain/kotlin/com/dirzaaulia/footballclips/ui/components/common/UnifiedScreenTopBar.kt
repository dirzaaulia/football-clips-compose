package com.dirzaaulia.footballclips.ui.components.common

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Diamond
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.ui.adaptive.LocalWindowSizeProfile
import com.dirzaaulia.footballclips.ui.components.filter.SeasonDropdownSelector
import com.dirzaaulia.footballclips.ui.home.HomeScreenTopBarWebActions
import com.dirzaaulia.footballclips.ui.theme.VoltLime

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun UnifiedScreenTopBar(
    title: String,
    isWeb: Boolean,
    isPremium: Boolean,
    selectedSeason: Int,
    onSeasonSelected: (Int) -> Unit,
    onOpenHub: () -> Unit,
    modifier: Modifier = Modifier,
    isLandscape: Boolean = false,
    onShowPaywall: (() -> Unit)? = null,
    extraActions: @Composable RowScope.() -> Unit = {},
    subHeaderContent: (@Composable () -> Unit)? = null,
) {
    val statusBarInset = WindowInsets.statusBars.asPaddingValues().calculateTopPadding()
    val fontScale = LocalDensity.current.fontScale
    val widthDp = LocalWindowSizeProfile.current.widthDp
    val moveSeasonToSubRow = !isWeb && fontScale >= 1.5f
    val barModifier = if (isWeb || fontScale >= 1.3f) Modifier else Modifier.height((if (isLandscape) 48.dp else 50.dp) + statusBarInset)
    Surface(color = MaterialTheme.colorScheme.surface, modifier = modifier) {
        Column(modifier = Modifier.fillMaxWidth()) {
            TopAppBar(
                modifier = barModifier,
                windowInsets = TopAppBarDefaults.windowInsets,
                title = {
                    UnifiedTopBarTitle(title, isWeb, !isWeb && (fontScale >= 1.5f || widthDp < 340.dp), selectedSeason, onSeasonSelected, !moveSeasonToSubRow, !isWeb && widthDp < 400.dp)
                },
                actions = {
                    UnifiedTopBarActions(isWeb, isPremium, widthDp, fontScale, onShowPaywall, onOpenHub, extraActions)
                },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = MaterialTheme.colorScheme.surface),
            )
            if (moveSeasonToSubRow) CompactSeasonSubRow(selectedSeason, onSeasonSelected)
            subHeaderContent?.invoke()
        }
    }
}

@Composable
private fun UnifiedTopBarActions(
    isWeb: Boolean,
    isPremium: Boolean,
    widthDp: androidx.compose.ui.unit.Dp,
    fontScale: Float,
    onShowPaywall: (() -> Unit)?,
    onOpenHub: () -> Unit,
    extraActions: @Composable RowScope.() -> Unit,
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(if (widthDp < 400.dp) 2.dp else 4.dp),
        modifier = Modifier.padding(end = if (isWeb) 0.dp else 4.dp),
    ) {
        extraActions()
        if (isWeb && onShowPaywall != null) {
            HomeScreenTopBarWebActions(isPremium = isPremium, onShowPaywall = onShowPaywall)
        } else {
            HubProfileCapsuleButton(
                isPremium = isPremium,
                showLabel = widthDp >= 340.dp,
                useShortLabel = isPremium || fontScale >= 1.5f || widthDp < 400.dp,
                onClick = onOpenHub,
            )
        }
    }
}

@Composable
private fun CompactSeasonSubRow(selectedSeason: Int, onSeasonSelected: (Int) -> Unit) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        SeasonDropdownSelector(selectedSeason = selectedSeason, onSeasonSelected = onSeasonSelected, isCompact = true)
    }
}

@Composable
private fun UnifiedTopBarTitle(
    title: String,
    isWeb: Boolean,
    isCompactTitle: Boolean,
    selectedSeason: Int,
    onSeasonSelected: (Int) -> Unit,
    showSeasonSelector: Boolean,
    preferShortSeason: Boolean,
) {
    val titleStyle = when {
        isWeb -> MaterialTheme.typography.headlineLarge
        isCompactTitle -> MaterialTheme.typography.titleMedium
        else -> MaterialTheme.typography.titleLarge
    }
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Text(
            text = title,
            style = titleStyle,
            fontWeight = FontWeight.Black,
            color = MaterialTheme.colorScheme.onSurface,
            letterSpacing = if (isWeb) 1.sp else (-0.5).sp,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f, fill = false),
        )
        if (showSeasonSelector) {
            SeasonDropdownSelector(
                selectedSeason = selectedSeason,
                onSeasonSelected = onSeasonSelected,
                isCompact = !isWeb,
                preferShortLabel = preferShortSeason,
            )
        }
    }
}

@Composable
fun HubProfileCapsuleButton(
    isPremium: Boolean,
    showLabel: Boolean,
    useShortLabel: Boolean,
    onClick: () -> Unit,
) {
    val bgColor = if (isPremium) VoltLime.copy(alpha = 0.16f) else MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.7f)
    val borderColor = if (isPremium) VoltLime.copy(alpha = 0.55f) else MaterialTheme.colorScheme.primary.copy(alpha = 0.45f)
    val tintColor = if (isPremium) VoltLime else MaterialTheme.colorScheme.primary
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(16.dp),
        color = bgColor,
        border = BorderStroke(width = 1.dp, color = borderColor),
        modifier = Modifier.heightIn(min = 32.dp),
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp),
            modifier = Modifier.padding(horizontal = if (showLabel) 10.dp else 8.dp, vertical = 6.dp),
        ) {
            Icon(
                imageVector = if (isPremium) Icons.Default.Star else Icons.Default.Diamond,
                contentDescription = if (isPremium) "Pro Hub" else "Quick Hub",
                tint = tintColor,
                modifier = Modifier.size(14.dp),
            )
            if (showLabel) {
                Text(
                    text = if (isPremium || useShortLabel) "PRO" else "UPGRADE",
                    fontSize = 11.sp, fontWeight = FontWeight.Black, color = tintColor,
                    letterSpacing = 0.4.sp, maxLines = 1, softWrap = false,
                )
            }
        }
    }
}
