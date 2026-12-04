package com.dirzaaulia.footballclips.ui.info

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.UriHandler
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.dirzaaulia.footballclips.data.admob.ConsentController
import com.dirzaaulia.footballclips.data.model.remote.Profile

@Composable
internal fun InfoSettingsLandscapeGrid(
    profile: Profile?,
    isPremium: Boolean,
    isDarkMode: Boolean,
    isSpoilerFree: Boolean,
    isMerchandiseEnabled: Boolean,
    favoriteCount: Int,
    uriHandler: UriHandler,
    onSignIn: () -> Unit,
    onSignOut: () -> Unit,
    onToggleDarkMode: (Boolean) -> Unit,
    onToggleSpoilerFree: (Boolean) -> Unit,
    onOpenMyClubs: () -> Unit,
    onToggleMerchandise: (Boolean) -> Unit,
    onShowPaywall: () -> Unit,
    onCheckUpdates: () -> Unit = {},
    offerings: Any? = null,
    onPurchaseTip: (Any) -> Unit = {},
    modifier: Modifier = Modifier,
) {
    val showPrivacyOptions by ConsentController.isPrivacyOptionsRequired.collectAsStateWithLifecycle()
    LazyVerticalGrid(
        columns = GridCells.Fixed(2),
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(bottom = 60.dp, start = 16.dp, end = 16.dp, top = 8.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item(span = { GridItemSpan(maxLineSpan) }) {
            AccountProfileCard(profile = profile, isPremium = isPremium, onSignIn = onSignIn, onSignOut = onSignOut)
        }
        item { ThemeSettingsCard(isDarkMode = isDarkMode, onToggleDarkMode = onToggleDarkMode) }
        item { SpoilerFreeSettingsCard(isSpoilerFree = isSpoilerFree, onToggleSpoilerFree = onToggleSpoilerFree) }
        item { MyClubsSettingsCard(favoriteCount = favoriteCount, onOpenMyClubs = onOpenMyClubs) }
        item(span = { GridItemSpan(maxLineSpan) }) {
            MerchandiseSettingsCard(
                isEnabled = isMerchandiseEnabled,
                isPremium = isPremium,
                onToggle = onToggleMerchandise,
                onShowPaywall = onShowPaywall,
            )
        }
        item(span = { GridItemSpan(maxLineSpan) }) {
            SupportDeveloperCard(
                initialExpanded = false,
                uriHandler = uriHandler,
                offerings = offerings,
                onPurchaseTip = onPurchaseTip,
            )
        }
        item { DataSourceCard(initialExpanded = false) }
        item { AccountPurchasesCard(initialExpanded = false) }
        if (favoriteCount > 0) {
            item(span = { GridItemSpan(maxLineSpan) }) { NotificationSettingsCard() }
        }
        if (showPrivacyOptions) {
            item(span = { GridItemSpan(maxLineSpan) }) { AdPrivacySettingsCard() }
        }
        item(span = { GridItemSpan(maxLineSpan) }) { AppUpdatesCard(onCheckUpdates = onCheckUpdates) }
        if (isMerchandiseEnabled) {
            item { AmazonAffiliateDisclosureCard(initialExpanded = false) }
        }
        item { DisclaimerCard(initialExpanded = false) }
        item { PrivacyPolicyCard(initialExpanded = false) }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun InfoSettingsWideLayout(
    profile: Profile?,
    isPremium: Boolean,
    isDarkMode: Boolean,
    isSpoilerFree: Boolean,
    isMerchandiseEnabled: Boolean,
    favoriteCount: Int,
    scrollState: ScrollState,
    uriHandler: UriHandler,
    onSignIn: () -> Unit,
    onSignOut: () -> Unit,
    onToggleDarkMode: (Boolean) -> Unit,
    onToggleSpoilerFree: (Boolean) -> Unit,
    onOpenMyClubs: () -> Unit,
    onToggleMerchandise: (Boolean) -> Unit,
    onShowPaywall: () -> Unit,
    onCheckUpdates: () -> Unit = {},
    offerings: Any? = null,
    onPurchaseTip: (Any) -> Unit = {},
    modifier: Modifier = Modifier,
) {
    val showPrivacyOptions by ConsentController.isPrivacyOptionsRequired.collectAsStateWithLifecycle()
    Column(
        modifier = modifier
            .fillMaxSize()
            .padding(horizontal = 20.dp, vertical = 12.dp)
            .verticalScroll(scrollState),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(20.dp),
    ) {
        WasmHeroBanner()
        AccountProfileCard(profile = profile, isPremium = isPremium, onSignIn = onSignIn, onSignOut = onSignOut)
        FlowRow(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(20.dp),
            verticalArrangement = Arrangement.spacedBy(20.dp),
            maxItemsInEachRow = 2,
        ) {
            ThemeSettingsCard(
                isDarkMode = isDarkMode,
                onToggleDarkMode = onToggleDarkMode,
                modifier = Modifier.weight(1f).widthIn(min = 280.dp),
            )
            SpoilerFreeSettingsCard(
                isSpoilerFree = isSpoilerFree,
                onToggleSpoilerFree = onToggleSpoilerFree,
                modifier = Modifier.weight(1f).widthIn(min = 280.dp),
            )
            MyClubsSettingsCard(
                favoriteCount = favoriteCount,
                onOpenMyClubs = onOpenMyClubs,
                modifier = Modifier.weight(1f).widthIn(min = 280.dp),
            )
            if (favoriteCount > 0) {
                NotificationSettingsCard(modifier = Modifier.fillMaxWidth())
            }
            if (showPrivacyOptions) {
                AdPrivacySettingsCard(modifier = Modifier.fillMaxWidth())
            }
            AppUpdatesCard(onCheckUpdates = onCheckUpdates, modifier = Modifier.fillMaxWidth())
            MerchandiseSettingsCard(
                isEnabled = isMerchandiseEnabled,
                isPremium = isPremium,
                onToggle = onToggleMerchandise,
                onShowPaywall = onShowPaywall,
                modifier = Modifier.fillMaxWidth(),
            )
            SupportDeveloperCard(
                initialExpanded = false,
                uriHandler = uriHandler,
                offerings = offerings,
                onPurchaseTip = onPurchaseTip,
                modifier = Modifier.fillMaxWidth(),
            )
            DataSourceCard(initialExpanded = false, modifier = Modifier.weight(1f).widthIn(min = 280.dp))
            AccountPurchasesCard(initialExpanded = false, modifier = Modifier.weight(1f).widthIn(min = 280.dp))
            if (isMerchandiseEnabled) {
                AmazonAffiliateDisclosureCard(
                    initialExpanded = false,
                    modifier = Modifier.weight(1f).widthIn(min = 280.dp),
                )
            }
            DisclaimerCard(initialExpanded = false, modifier = Modifier.weight(1f).widthIn(min = 280.dp))
            PrivacyPolicyCard(initialExpanded = false, modifier = Modifier.weight(1f).widthIn(min = 280.dp))
        }
        Spacer(modifier = Modifier.height(120.dp))
    }
}
