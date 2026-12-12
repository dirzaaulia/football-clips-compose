package com.dirzaaulia.footballclips.ui.components.hub

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForwardIos
import androidx.compose.material.icons.filled.DarkMode
import androidx.compose.material.icons.filled.LightMode
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.ShoppingBag
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

@Composable
internal fun HubActionRow(
    icon: ImageVector,
    title: String,
    subtitle: String,
    onClick: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        HubRowIconAndLabels(
            icon = icon,
            title = title,
            subtitle = subtitle,
            modifier = Modifier.weight(1f),
        )
        Icon(
            imageVector = Icons.AutoMirrored.Filled.ArrowForwardIos,
            contentDescription = null,
            tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.6f),
            modifier = Modifier.size(14.dp),
        )
    }
}

@Composable
internal fun HubThemeToggleRow(
    isDarkMode: Boolean,
    onToggleDarkMode: (Boolean) -> Unit,
) {
    HubSwitchRow(
        icon = if (isDarkMode) Icons.Default.DarkMode else Icons.Default.LightMode,
        title = "Theme Appearance",
        subtitle = if (isDarkMode) "Dark Mode active" else "Light Mode active",
        checked = isDarkMode,
        onCheckedChange = onToggleDarkMode,
    )
}

@Composable
internal fun HubSwitchRow(
    icon: ImageVector,
    title: String,
    subtitle: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onCheckedChange(!checked) }
            .padding(horizontal = 16.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        HubRowIconAndLabels(
            icon = icon,
            title = title,
            subtitle = subtitle,
            modifier = Modifier.weight(1f),
        )
        Spacer(modifier = Modifier.width(12.dp))
        Switch(
            checked = checked,
            onCheckedChange = onCheckedChange,
        )
    }
}

@Composable
private fun HubRowIconAndLabels(
    icon: ImageVector,
    title: String,
    subtitle: String,
    modifier: Modifier = Modifier,
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = modifier,
    ) {
        Box(
            modifier = Modifier
                .size(36.dp)
                .clip(RoundedCornerShape(10.dp))
                .background(MaterialTheme.colorScheme.primary.copy(alpha = 0.12f)),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = icon,
                contentDescription = title,
                tint = MaterialTheme.colorScheme.primary,
                modifier = Modifier.size(18.dp),
            )
        }
        Spacer(modifier = Modifier.width(12.dp))
        Column {
            Text(
                text = title,
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.SemiBold,
                color = MaterialTheme.colorScheme.onSurface,
            )
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}

@Composable
internal fun HubTogglesGroupCard(
    isSpoilerFreeMode: Boolean,
    isDarkMode: Boolean,
    onToggleSpoilerFree: (Boolean) -> Unit,
    onToggleDarkMode: (Boolean) -> Unit,
) {
    Surface(
        shape = RoundedCornerShape(16.dp),
        color = MaterialTheme.colorScheme.surfaceContainerLow,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f)),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            HubSwitchRow(
                icon = if (isSpoilerFreeMode) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                title = "Spoiler-Free Mode",
                subtitle = if (isSpoilerFreeMode) "Scores hidden until you tap" else "Scores visible in feeds",
                checked = isSpoilerFreeMode,
                onCheckedChange = onToggleSpoilerFree,
            )
            HorizontalDivider(
                color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.25f),
                modifier = Modifier.padding(horizontal = 16.dp),
            )
            HubThemeToggleRow(
                isDarkMode = isDarkMode,
                onToggleDarkMode = onToggleDarkMode,
            )
        }
    }
}

@Composable
internal fun HubNavigationGroupCard(
    favoriteClubsCount: Int,
    isMerchandiseEnabled: Boolean,
    onOpenMyClubs: () -> Unit,
    onNavigateToStore: () -> Unit,
    onNavigateToSettings: () -> Unit,
) {
    Surface(
        shape = RoundedCornerShape(16.dp),
        color = MaterialTheme.colorScheme.surfaceContainerLow,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f)),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            HubActionRow(
                icon = Icons.Default.Star,
                title = if (favoriteClubsCount > 0) "My Clubs ($favoriteClubsCount)" else "My Clubs",
                subtitle = if (favoriteClubsCount > 0) "Manage followed clubs & alerts" else "Follow clubs for alerts & filters",
                onClick = onOpenMyClubs,
            )
            if (isMerchandiseEnabled) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.25f), modifier = Modifier.padding(horizontal = 16.dp))
                HubActionRow(Icons.Default.ShoppingBag, "Club Store", "Official kits, gear & merchandise", onClick = onNavigateToStore)
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.25f), modifier = Modifier.padding(horizontal = 16.dp))
            HubActionRow(Icons.Default.Settings, "App Settings", "Preferences, notifications & sources", onClick = onNavigateToSettings)
        }
    }
}
