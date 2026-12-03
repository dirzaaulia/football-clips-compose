package com.dirzaaulia.footballclips.ui.info

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Gavel
import androidx.compose.material.icons.filled.PrivacyTip
import androidx.compose.material.icons.filled.ShoppingBag
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.dirzaaulia.footballclips.data.admob.ConsentController
import com.dirzaaulia.footballclips.data.analytics.AppAnalytics
import com.dirzaaulia.footballclips.data.billing.CustomerInfoModel
import com.dirzaaulia.footballclips.data.model.remote.Profile
import com.dirzaaulia.footballclips.data.model.remote.SupportedClub
import com.dirzaaulia.footballclips.ui.components.common.MyClubsBottomSheet
import com.dirzaaulia.footballclips.ui.components.paywall.PaywallBottomSheet
import com.dirzaaulia.footballclips.ui.home.HomeViewModel
import com.dirzaaulia.footballclips.ui.home.clearBillingStatus
import com.dirzaaulia.footballclips.ui.home.purchasePackage
import com.dirzaaulia.footballclips.ui.home.restorePurchases
import com.dirzaaulia.footballclips.ui.home.retryOfferings
import com.dirzaaulia.footballclips.ui.home.signIn
import com.dirzaaulia.footballclips.ui.home.signOut
import com.dirzaaulia.footballclips.ui.home.toggleFavoriteClub

@Composable
internal fun DisclaimerCard(
    initialExpanded: Boolean,
    modifier: Modifier = Modifier,
) {
    CollapsibleInfoCard(
        title = "Disclaimer",
        icon = Icons.Default.Gavel,
        initialExpanded = initialExpanded,
        modifier = modifier,
    ) {
        Text(
            text = "All team/league names, logos, and brands used in this application are the property of their respective owners. They are used strictly for identification and informational purposes under fair use. This application is unofficial and is not affiliated with, sponsored by, or endorsed by any football club, league, or broadcaster.",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}

@Composable
internal fun PrivacyPolicyCard(
    initialExpanded: Boolean,
    modifier: Modifier = Modifier,
) {
    val uriHandler = LocalUriHandler.current
    val showPrivacyOptions by ConsentController.isPrivacyOptionsRequired.collectAsStateWithLifecycle()

    CollapsibleInfoCard(
        title = "Privacy Policy & Terms",
        icon = Icons.Default.PrivacyTip,
        initialExpanded = initialExpanded,
        modifier = modifier,
    ) {
        Text(
            text = "Football Highlights & Clips uses official YouTube API Services and player embeds. By accessing or using this service, you agree to be bound by the YouTube Terms of Service and Google Privacy Policy. Review our full legal documentation below:",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurface,
        )
        Spacer(Modifier.height(14.dp))
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            ExpressiveSupportCard(
                title = "Privacy Policy",
                subtitle = "fc.dirzaaulia.com/privacy",
                icon = Icons.Default.PrivacyTip,
                onClick = { uriHandler.openUri("https://fc.dirzaaulia.com/privacy") },
                modifier = Modifier.weight(1f),
            )
            ExpressiveSupportCard(
                title = "Terms & Conditions",
                subtitle = "fc.dirzaaulia.com/terms",
                icon = Icons.Default.Gavel,
                onClick = { uriHandler.openUri("https://fc.dirzaaulia.com/terms") },
                modifier = Modifier.weight(1f),
            )
        }
        if (showPrivacyOptions) {
            Spacer(Modifier.height(8.dp))
            ExpressiveSupportCard(
                title = "Ad Privacy Settings",
                subtitle = "Manage EEA / UK consent preferences",
                icon = Icons.Default.PrivacyTip,
                onClick = { ConsentController.showPrivacyOptionsForm() },
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}

@Composable
internal fun AdPrivacySettingsCard(modifier: Modifier = Modifier) {
    ExpressiveSupportCard(
        title = "Ad Privacy Settings",
        subtitle = "Manage GDPR / EEA / UK ad consent preferences",
        icon = Icons.Default.PrivacyTip,
        onClick = { ConsentController.showPrivacyOptionsForm() },
        modifier = modifier.fillMaxWidth(),
    )
}

@Composable
internal fun AmazonAffiliateDisclosureCard(
    initialExpanded: Boolean,
    modifier: Modifier = Modifier,
) {
    CollapsibleInfoCard(
        title = "Affiliate Disclosure",
        icon = Icons.Default.ShoppingBag,
        initialExpanded = initialExpanded,
        modifier = modifier,
    ) {
        Text(
            text = "Football Highlights & Clips participates in the Amazon Services LLC Associates Program and other global affiliate networks. When you tap a club gear link and make a qualifying purchase, we may earn a small commission at no additional cost to you.",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}

@Composable
internal fun InfoScreenSheets(
    showMyClubsSheet: Boolean,
    showPaywall: Boolean,
    favoriteClubs: Set<String>,
    supportedClubs: List<SupportedClub>,
    analytics: AppAnalytics?,
    homeViewModel: HomeViewModel?,
    isPremium: Boolean,
    profile: Profile?,
    customerInfo: CustomerInfoModel?,
    offerings: Any?,
    isBillingLoading: Boolean,
    onDismissMyClubs: () -> Unit,
    onDismissPaywall: () -> Unit,
) {
    if (showMyClubsSheet) {
        MyClubsBottomSheet(
            selectedClubIds = favoriteClubs,
            onToggleClub = { clubId ->
                analytics?.trackClubFollow(clubId, followed = !favoriteClubs.contains(clubId))
                homeViewModel?.toggleFavoriteClub(clubId)
            },
            onDismissRequest = onDismissMyClubs,
            clubs = supportedClubs,
            isPremium = isPremium,
        )
    }
    if (showPaywall) {
        PaywallBottomSheet(
            isPremium = isPremium,
            profile = profile,
            customerInfo = customerInfo,
            offerings = offerings,
            offeringsError = homeViewModel?.offeringsError?.collectAsStateWithLifecycle()?.value,
            billingStatusMessage = homeViewModel?.billingStatusMessage?.collectAsStateWithLifecycle()?.value,
            isLoading = isBillingLoading,
            onSignInClick = { homeViewModel?.signIn() },
            onPurchaseClick = { pkg -> homeViewModel?.purchasePackage(pkg) },
            onRestoreClick = { homeViewModel?.restorePurchases() },
            onRetryOfferings = { homeViewModel?.retryOfferings() },
            onSignOutClick = { homeViewModel?.signOut() },
            onDismiss = {
                homeViewModel?.clearBillingStatus()
                onDismissPaywall()
            },
        )
    }
}
