package com.dirzaaulia.footballclips.ui.info

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.FlowRowScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyGridScope
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.dirzaaulia.footballclips.data.admob.ConsentController

@Composable
internal fun InfoSettingsLandscapeGrid(
    props: InfoSettingsUiProps,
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
        infoLandscapePrimaryItems(props)
        infoLandscapeSecondaryItems(props, showPrivacyOptions)
    }
}

private fun LazyGridScope.infoLandscapePrimaryItems(props: InfoSettingsUiProps) {
    item(span = { GridItemSpan(maxLineSpan) }) {
        AccountProfileCard(props.profile, props.isPremium, props.onSignIn, props.onSignOut, props.onShowPaywall)
    }
    item { ThemeSettingsCard(props.isDarkMode, props.onToggleDarkMode) }
    item { SpoilerFreeSettingsCard(props.isSpoilerFree, props.onToggleSpoilerFree) }
    item { MyClubsSettingsCard(props.favoriteCount, props.onOpenMyClubs) }
    item(span = { GridItemSpan(maxLineSpan) }) {
        MerchandiseSettingsCard(props.isMerchandiseEnabled, props.isPremium, props.onToggleMerchandise, props.onShowPaywall)
    }
    item(span = { GridItemSpan(maxLineSpan) }) {
        SupportDeveloperCard(false, props.uriHandler, props.offerings, props.onPurchaseTip)
    }
}

private fun LazyGridScope.infoLandscapeSecondaryItems(
    props: InfoSettingsUiProps,
    showPrivacyOptions: Boolean,
) {
    item { DataSourceCard(initialExpanded = false) }
    if (props.onOpenDeveloperOptions != null) {
        item { DeveloperAccessCard(onOpenDeveloperOptions = props.onOpenDeveloperOptions) }
    }
    item { AccountPurchasesCard(initialExpanded = false) }
    if (props.favoriteCount > 0) {
        item(span = { GridItemSpan(maxLineSpan) }) { NotificationSettingsCard() }
    }
    if (showPrivacyOptions) {
        item(span = { GridItemSpan(maxLineSpan) }) { AdPrivacySettingsCard() }
    }
    item(span = { GridItemSpan(maxLineSpan) }) { AppUpdatesCard(onCheckUpdates = props.onCheckUpdates) }
    if (props.isMerchandiseEnabled) {
        item { AmazonAffiliateDisclosureCard(initialExpanded = false) }
    }
    item { DisclaimerCard(initialExpanded = false) }
    item { PrivacyPolicyCard(initialExpanded = false) }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun InfoSettingsWideLayout(
    props: InfoSettingsUiProps,
    scrollState: ScrollState,
    modifier: Modifier = Modifier,
) {
    val showPrivacyOptions by ConsentController.isPrivacyOptionsRequired.collectAsStateWithLifecycle()
    Column(
        modifier = modifier.fillMaxSize().padding(horizontal = 20.dp, vertical = 12.dp).verticalScroll(scrollState),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(20.dp),
    ) {
        WasmHeroBanner()
        AccountProfileCard(props.profile, props.isPremium, props.onSignIn, props.onSignOut, props.onShowPaywall)
        FlowRow(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(20.dp),
            verticalArrangement = Arrangement.spacedBy(20.dp),
            maxItemsInEachRow = 2,
        ) {
            InfoWidePrimaryCards(props, showPrivacyOptions)
            InfoWideFooterCards(props)
        }
        Spacer(modifier = Modifier.height(120.dp))
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun FlowRowScope.InfoWidePrimaryCards(
    props: InfoSettingsUiProps,
    showPrivacyOptions: Boolean,
) {
    val halfWidth = Modifier.weight(1f).widthIn(min = 280.dp)
    ThemeSettingsCard(props.isDarkMode, props.onToggleDarkMode, modifier = halfWidth)
    SpoilerFreeSettingsCard(props.isSpoilerFree, props.onToggleSpoilerFree, modifier = halfWidth)
    MyClubsSettingsCard(props.favoriteCount, props.onOpenMyClubs, modifier = halfWidth)
    if (props.favoriteCount > 0) NotificationSettingsCard(modifier = Modifier.fillMaxWidth())
    if (showPrivacyOptions) AdPrivacySettingsCard(modifier = Modifier.fillMaxWidth())
    AppUpdatesCard(onCheckUpdates = props.onCheckUpdates, modifier = Modifier.fillMaxWidth())
    MerchandiseSettingsCard(props.isMerchandiseEnabled, props.isPremium, props.onToggleMerchandise, props.onShowPaywall, Modifier.fillMaxWidth())
    SupportDeveloperCard(false, props.uriHandler, props.offerings, props.onPurchaseTip, Modifier.fillMaxWidth())
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun FlowRowScope.InfoWideFooterCards(props: InfoSettingsUiProps) {
    val halfWidth = Modifier.weight(1f).widthIn(min = 280.dp)
    DataSourceCard(initialExpanded = false, modifier = halfWidth)
    if (props.onOpenDeveloperOptions != null) {
        DeveloperAccessCard(onOpenDeveloperOptions = props.onOpenDeveloperOptions, modifier = halfWidth)
    }
    AccountPurchasesCard(initialExpanded = false, modifier = halfWidth)
    if (props.isMerchandiseEnabled) AmazonAffiliateDisclosureCard(initialExpanded = false, modifier = halfWidth)
    DisclaimerCard(initialExpanded = false, modifier = halfWidth)
    PrivacyPolicyCard(initialExpanded = false, modifier = halfWidth)
}
