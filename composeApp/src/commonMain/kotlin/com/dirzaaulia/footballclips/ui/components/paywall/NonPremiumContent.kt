package com.dirzaaulia.footballclips.ui.components.paywall

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Diamond
import androidx.compose.material.icons.filled.Info
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.dirzaaulia.footballclips.data.model.remote.Profile
import com.dirzaaulia.footballclips.ui.theme.AppBrand

@Composable
internal fun NonPremiumContent(
    profile: Profile?,
    displayInfo: OfferingDisplayInfo?,
    offeringsError: String? = null,
    billingStatusMessage: String? = null,
    onSignInClick: () -> Unit,
    onPurchaseClick: (Any) -> Unit,
    onRestoreClick: () -> Unit = {},
    onRetryOfferings: () -> Unit = {},
    onSignOutClick: () -> Unit,
) {
    PaywallHeroHeader()
    Spacer(modifier = Modifier.height(20.dp))
    PaywallBenefitsList()
    Spacer(modifier = Modifier.height(20.dp))
    PaywallAccountSyncSection(
        profile = profile,
        onSignInClick = onSignInClick,
        onSignOutClick = onSignOutClick,
    )
    Spacer(modifier = Modifier.height(20.dp))
    PaywallPurchaseActions(
        displayInfo = displayInfo,
        offeringsError = offeringsError,
        billingStatusMessage = billingStatusMessage,
        onPurchaseClick = onPurchaseClick,
        onRestoreClick = onRestoreClick,
        onRetryOfferings = onRetryOfferings,
    )
}

@Composable
private fun PaywallHeroHeader() {
    Icon(
        imageVector = Icons.Default.Diamond,
        contentDescription = null,
        tint = MaterialTheme.colorScheme.primary,
        modifier = Modifier.size(56.dp),
    )
    Spacer(modifier = Modifier.height(14.dp))
    Text(
        text = AppBrand.PRO_NAME,
        style = MaterialTheme.typography.headlineMedium,
        color = MaterialTheme.colorScheme.onSurface,
        fontWeight = FontWeight.ExtraBold,
    )
    Text(
        text = "Go 100% ad-free on Android and support ongoing development.",
        style = MaterialTheme.typography.bodyMedium,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        textAlign = TextAlign.Center,
        modifier = Modifier.padding(top = 6.dp),
    )
}

@Composable
private fun PaywallBenefitsList() {
    val benefits = listOf(
        "100% Ad-Free across all highlights, scores, and fixtures",
        "Customize or hide club merchandise recommendation shelves",
        "Optional Google Sign-In to sync Pro across Android devices",
        "Directly support ongoing ${AppBrand.FULL_NAME} server operations",
    )
    benefits.forEach { benefit ->
        Row(
            modifier = Modifier.fillMaxWidth().padding(vertical = 5.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(
                imageVector = Icons.Default.CheckCircle,
                contentDescription = null,
                tint = MaterialTheme.colorScheme.primary,
                modifier = Modifier.size(20.dp),
            )
            Spacer(modifier = Modifier.width(12.dp))
            Text(
                text = benefit,
                color = MaterialTheme.colorScheme.onSurface,
                style = MaterialTheme.typography.bodyMedium,
            )
        }
    }
}

@Composable
private fun PaywallAccountSyncSection(
    profile: Profile?,
    onSignInClick: () -> Unit,
    onSignOutClick: () -> Unit,
) {
    if (profile != null) {
        ConnectedAccountCard(email = profile.email, onSignOutClick = onSignOutClick)
        return
    }
    Surface(
        color = MaterialTheme.colorScheme.surfaceVariant,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
        shape = RoundedCornerShape(12.dp),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = Icons.Default.Info,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(18.dp),
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = "Optional Device Sync",
                        color = MaterialTheme.colorScheme.primary,
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold,
                    )
                }
                TextButton(onClick = onSignInClick) {
                    Text(text = "Sign In", fontWeight = FontWeight.Bold)
                }
            }
            Text(
                text = "You can upgrade directly via Google Play without signing in. Sign in anytime to sync Pro across Android devices.",
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                style = MaterialTheme.typography.bodySmall,
            )
        }
    }
}
