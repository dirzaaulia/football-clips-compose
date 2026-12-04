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
import androidx.compose.ui.platform.UriHandler
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.dirzaaulia.footballclips.data.admob.ConsentController
import com.dirzaaulia.footballclips.data.model.remote.Profile

@Composable
internal fun InfoSettingsPortraitLayout(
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
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        AccountProfileCard(
            profile = profile,
            isPremium = isPremium,
            onSignIn = onSignIn,
            onSignOut = onSignOut,
        )
        ThemeSettingsCard(
            isDarkMode = isDarkMode,
            onToggleDarkMode = onToggleDarkMode,
        )
        SpoilerFreeSettingsCard(
            isSpoilerFree = isSpoilerFree,
            onToggleSpoilerFree = onToggleSpoilerFree,
        )
        MyClubsSettingsCard(
            favoriteCount = favoriteCount,
            onOpenMyClubs = onOpenMyClubs,
        )
        if (favoriteCount > 0) {
            NotificationSettingsCard()
        }
        if (showPrivacyOptions) {
            AdPrivacySettingsCard()
        }
        AppUpdatesCard(onCheckUpdates = onCheckUpdates)
        MerchandiseSettingsCard(
            isEnabled = isMerchandiseEnabled,
            isPremium = isPremium,
            onToggle = onToggleMerchandise,
            onShowPaywall = onShowPaywall,
        )
        SupportDeveloperCard(
            initialExpanded = false,
            uriHandler = uriHandler,
            offerings = offerings,
            onPurchaseTip = onPurchaseTip,
        )
        DataSourceCard(initialExpanded = false)
        AccountPurchasesCard(initialExpanded = false)
        if (isMerchandiseEnabled) {
            AmazonAffiliateDisclosureCard(initialExpanded = false)
        }
        DisclaimerCard(initialExpanded = false)
        PrivacyPolicyCard(initialExpanded = false)

        Spacer(modifier = Modifier.height(120.dp))
    }
}
