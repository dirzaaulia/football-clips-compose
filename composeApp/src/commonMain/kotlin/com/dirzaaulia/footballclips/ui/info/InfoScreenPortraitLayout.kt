package com.dirzaaulia.footballclips.ui.info

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.dirzaaulia.footballclips.data.admob.ConsentController

@Composable
internal fun InfoSettingsPortraitLayout(
    props: InfoSettingsUiProps,
    scrollState: ScrollState,
    modifier: Modifier = Modifier,
) {
    val showPrivacyOptions by ConsentController.isPrivacyOptionsRequired.collectAsStateWithLifecycle()
    Column(
        modifier = modifier.fillMaxSize().padding(horizontal = 20.dp, vertical = 12.dp).verticalScroll(scrollState),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        InfoPortraitPrimarySection(props, showPrivacyOptions)
        InfoPortraitFooterSection(props)
        Spacer(modifier = Modifier.height(120.dp))
    }
}

@Composable
private fun InfoPortraitPrimarySection(
    props: InfoSettingsUiProps,
    showPrivacyOptions: Boolean,
) {
    AccountProfileCard(props.profile, props.isPremium, props.onSignIn, props.onSignOut, props.onShowPaywall)
    ThemeSettingsCard(props.isDarkMode, props.onToggleDarkMode)
    SpoilerFreeSettingsCard(props.isSpoilerFree, props.onToggleSpoilerFree)
    MyClubsSettingsCard(props.favoriteCount, props.onOpenMyClubs)
    if (props.favoriteCount > 0) NotificationSettingsCard()
    if (showPrivacyOptions) AdPrivacySettingsCard()
    if (props.onOpenDeveloperOptions != null) DeveloperAccessCard(props.onOpenDeveloperOptions)
}

@Composable
private fun InfoPortraitFooterSection(props: InfoSettingsUiProps) {
    AppUpdatesCard(onCheckUpdates = props.onCheckUpdates)
    MerchandiseSettingsCard(props.isMerchandiseEnabled, props.isPremium, props.onToggleMerchandise, props.onShowPaywall)
    SupportDeveloperCard(false, props.uriHandler, props.offerings, props.onPurchaseTip)
    DataSourceCard(initialExpanded = false)
    AccountPurchasesCard(initialExpanded = false)
    if (props.isMerchandiseEnabled) AmazonAffiliateDisclosureCard(initialExpanded = false)
    DisclaimerCard(initialExpanded = false)
    PrivacyPolicyCard(initialExpanded = false)
}
