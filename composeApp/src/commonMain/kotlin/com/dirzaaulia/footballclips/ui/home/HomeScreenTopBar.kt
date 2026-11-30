package com.dirzaaulia.footballclips.ui.home

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBars
import androidx.compose.material3.ExperimentalMaterial3Api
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
import com.dirzaaulia.footballclips.util.isDeveloperModeAllowed

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun HomeScreenTopBar(
    isWeb: Boolean,
    isLandscape: Boolean = false,
    isPremium: Boolean,
    favoriteClubsCount: Int = 0,
    selectedSeason: Int = 2026,
    onSeasonSelected: (Int) -> Unit = {},
    onTitleTap: () -> Unit,
    onShowMyClubs: () -> Unit = {},
    onShowPaywall: () -> Unit,
    onShowFilter: () -> Unit,
    isMerchandiseEnabled: Boolean = false,
    onNavigateToStore: () -> Unit = {},
    onNavigateToSettings: () -> Unit = {},
    onOpenHub: () -> Unit = {},
) {
    val statusBarInset = WindowInsets.statusBars.asPaddingValues().calculateTopPadding()
    val fontScale = LocalDensity.current.fontScale
    val widthDp = LocalWindowSizeProfile.current.widthDp
    val isLargeFont = fontScale >= 1.3f
    val moveSeasonToSubRow = !isWeb && fontScale >= 1.5f

    Surface(color = MaterialTheme.colorScheme.surface) {
        Column(modifier = Modifier.fillMaxWidth()) {
            TopAppBar(
                modifier = if (isWeb || isLargeFont) Modifier else Modifier.height((if (isLandscape) 48.dp else 50.dp) + statusBarInset),
                windowInsets = TopAppBarDefaults.windowInsets,
                title = {
                    HomeScreenTitle(
                        isWeb = isWeb,
                        selectedSeason = selectedSeason,
                        onSeasonSelected = onSeasonSelected,
                        onTitleTap = onTitleTap,
                        showSeasonSelector = !moveSeasonToSubRow,
                        preferShortSeason = !isWeb && widthDp < 400.dp,
                    )
                },
                actions = {
                    if (isWeb) {
                        HomeScreenTopBarWebActions(isPremium = isPremium, onShowPaywall = onShowPaywall)
                    } else {
                        HomeScreenTopBarMobileActions(
                            isPremium = isPremium,
                            favoriteClubsCount = favoriteClubsCount,
                            onShowMyClubs = onShowMyClubs,
                            onShowFilter = onShowFilter,
                            onOpenHub = onOpenHub,
                        )
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = MaterialTheme.colorScheme.surface,
                ),
            )
            if (moveSeasonToSubRow) {
                HomeSeasonSubRow(
                    selectedSeason = selectedSeason,
                    onSeasonSelected = onSeasonSelected,
                )
            }
        }
    }
}

@Composable
private fun HomeSeasonSubRow(
    selectedSeason: Int,
    onSeasonSelected: (Int) -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        SeasonDropdownSelector(
            selectedSeason = selectedSeason,
            onSeasonSelected = onSeasonSelected,
            isCompact = true,
        )
    }
}

@Composable
private fun HomeScreenTitle(
    isWeb: Boolean,
    selectedSeason: Int,
    onSeasonSelected: (Int) -> Unit,
    onTitleTap: () -> Unit,
    showSeasonSelector: Boolean,
    preferShortSeason: Boolean,
) {
    val fontScale = LocalDensity.current.fontScale
    val widthDp = LocalWindowSizeProfile.current.widthDp
    val isCompactTitle = !isWeb && (fontScale >= 1.5f || widthDp < 340.dp)
    val titleStyle = when {
        isWeb -> MaterialTheme.typography.headlineLarge
        isCompactTitle -> MaterialTheme.typography.titleMedium
        else -> MaterialTheme.typography.titleLarge
    }
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Row(
            modifier = Modifier
                .weight(1f, fill = false)
                .clickable {
                    if (!isWeb && isDeveloperModeAllowed) {
                        onTitleTap()
                    }
                }
                .padding(vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = "Highlights",
                style = titleStyle,
                fontWeight = FontWeight.Black,
                color = MaterialTheme.colorScheme.onSurface,
                letterSpacing = (-0.5).sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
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
