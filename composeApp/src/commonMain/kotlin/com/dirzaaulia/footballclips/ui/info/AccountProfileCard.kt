package com.dirzaaulia.footballclips.ui.info

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.dirzaaulia.footballclips.data.model.remote.Profile

@Composable
internal fun AccountProfileCard(
    profile: Profile?,
    isPremium: Boolean,
    onSignIn: () -> Unit,
    onSignOut: () -> Unit,
    onShowPaywall: () -> Unit = {},
    modifier: Modifier = Modifier,
) {
    Card(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f)),
    ) {
        Column(modifier = Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            AccountHeaderRow(profile, isPremium, onSignIn, onSignOut)
            if (!isPremium || profile == null) {
                AccountProAndSyncActions(isPremium, profile != null, onShowPaywall, onSignIn, onSignOut)
            }
        }
    }
}

@Composable
private fun AccountHeaderRow(
    profile: Profile?,
    isPremium: Boolean,
    onSignIn: () -> Unit,
    onSignOut: () -> Unit,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        AccountAvatarAndDetails(profile = profile, isPremium = isPremium, modifier = Modifier.weight(1f))
        if (profile != null) {
            Spacer(modifier = Modifier.width(8.dp))
            AccountActionButton(isSignedIn = true, onSignIn = onSignIn, onSignOut = onSignOut)
        }
    }
}

@Composable
private fun AccountProAndSyncActions(
    isPremium: Boolean,
    isSignedIn: Boolean,
    onShowPaywall: () -> Unit,
    onSignIn: () -> Unit,
    onSignOut: () -> Unit,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (!isPremium) {
            Surface(
                onClick = onShowPaywall,
                shape = RoundedCornerShape(20.dp),
                color = MaterialTheme.colorScheme.primary,
                modifier = Modifier.weight(1f),
            ) {
                Text(
                    text = "Upgrade to Pro",
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = FontWeight.Black,
                    color = MaterialTheme.colorScheme.onPrimary,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 9.dp),
                )
            }
        }
        if (!isSignedIn) {
            AccountActionButton(
                isSignedIn = false,
                onSignIn = onSignIn,
                onSignOut = onSignOut,
            )
        }
    }
}

@Composable
private fun AccountAvatarAndDetails(
    profile: Profile?,
    isPremium: Boolean,
    modifier: Modifier = Modifier,
) {
    val displayName = profile?.displayName?.takeIf { it.isNotBlank() }
        ?: profile?.email
        ?: if (profile != null) "Signed In" else "Pro & Account Sync"
    val subtitle = when {
        profile == null -> "Sign in only to buy Pro or sync your entitlement across devices"
        isPremium -> "PRO Subscriber • Synced"
        else -> "Free Account • Upgrade to remove ads"
    }
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically) {
        Surface(
            color = MaterialTheme.colorScheme.primary.copy(alpha = 0.15f),
            shape = RoundedCornerShape(10.dp),
            modifier = Modifier.size(40.dp),
        ) {
            Icon(Icons.Default.AccountCircle, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.padding(8.dp))
        }
        Spacer(Modifier.width(14.dp))
        Column {
            Text(displayName, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 2, overflow = TextOverflow.Ellipsis)
        }
    }
}

@Composable
private fun AccountActionButton(
    isSignedIn: Boolean,
    onSignIn: () -> Unit,
    onSignOut: () -> Unit,
) {
    if (isSignedIn) {
        IconButton(onClick = onSignOut) {
            Icon(
                imageVector = Icons.AutoMirrored.Filled.Logout,
                contentDescription = "Sign Out",
                tint = MaterialTheme.colorScheme.error,
            )
        }
    } else {
        Surface(
            onClick = onSignIn,
            shape = RoundedCornerShape(20.dp),
            color = MaterialTheme.colorScheme.primary.copy(alpha = 0.15f),
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.4f)),
        ) {
            Text(
                text = "Sign In",
                style = MaterialTheme.typography.labelMedium,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.primary,
                modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp),
            )
        }
    }
}
