package com.dirzaaulia.footballclips.ui.home

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Diamond
import androidx.compose.material.icons.filled.FilterList
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.outlined.StarBorder
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.ui.adaptive.LocalWindowSizeProfile
import com.dirzaaulia.footballclips.ui.theme.VoltLime

@Composable
internal fun HomeScreenTopBarMobileActions(
    isPremium: Boolean,
    favoriteClubsCount: Int,
    onShowMyClubs: () -> Unit,
    onShowFilter: () -> Unit,
    onOpenHub: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val widthDp = LocalWindowSizeProfile.current.widthDp
    val fontScale = LocalDensity.current.fontScale
    val isNarrow = widthDp < 340.dp
    val isCompactPhone = widthDp < 400.dp
    val iconButtonSize = when {
        isNarrow -> 28.dp
        isCompactPhone -> 32.dp
        else -> 34.dp
    }
    val actionSpacing = if (isCompactPhone) 2.dp else 4.dp

    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(actionSpacing),
        modifier = modifier.padding(end = 4.dp),
    ) {
        FilterActionButton(onShowFilter = onShowFilter, buttonSize = iconButtonSize)
        MyClubsActionButton(
            favoriteClubsCount = favoriteClubsCount,
            onShowMyClubs = onShowMyClubs,
            buttonSize = iconButtonSize,
        )
        HubProfileCapsuleButton(
            isPremium = isPremium,
            showLabel = !isNarrow,
            useShortLabel = isPremium || fontScale >= 1.5f || isCompactPhone,
            onClick = onOpenHub,
        )
    }
}

@Composable
private fun FilterActionButton(
    onShowFilter: () -> Unit,
    buttonSize: Dp = 34.dp,
) {
    IconButton(onClick = onShowFilter, modifier = Modifier.size(buttonSize)) {
        Icon(
            imageVector = Icons.Default.FilterList,
            contentDescription = "Filter Highlights",
            tint = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.size(19.dp),
        )
    }
}

@Composable
internal fun MyClubsActionButton(
    favoriteClubsCount: Int,
    onShowMyClubs: () -> Unit,
    buttonSize: Dp = 34.dp,
) {
    IconButton(onClick = onShowMyClubs, modifier = Modifier.size(buttonSize)) {
        BadgedBox(
            badge = {
                if (favoriteClubsCount > 0) {
                    Badge(containerColor = Color(0xFFFFB300), contentColor = Color.Black) {
                        Text(text = "$favoriteClubsCount", fontSize = 9.sp, fontWeight = FontWeight.Bold)
                    }
                }
            },
        ) {
            Icon(
                imageVector = if (favoriteClubsCount > 0) Icons.Default.Star else Icons.Outlined.StarBorder,
                contentDescription = "My Clubs",
                tint = if (favoriteClubsCount > 0) Color(0xFFFFB300) else MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.size(19.dp),
            )
        }
    }
}

@Composable
private fun HubProfileCapsuleButton(
    isPremium: Boolean,
    showLabel: Boolean,
    useShortLabel: Boolean,
    onClick: () -> Unit,
) {
    val accentColor = if (isPremium) VoltLime else MaterialTheme.colorScheme.primary
    val containerColor = accentColor.copy(alpha = if (isPremium) 0.15f else 0.12f)
    val borderColor = accentColor.copy(alpha = if (isPremium) 0.5f else 0.4f)

    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(18.dp),
        color = containerColor,
        border = BorderStroke(1.dp, borderColor),
        modifier = Modifier.heightIn(min = if (showLabel) 34.dp else 28.dp),
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(5.dp),
            modifier = Modifier.padding(horizontal = if (showLabel) 10.dp else 8.dp, vertical = 4.dp),
        ) {
            Icon(
                imageVector = if (isPremium) Icons.Default.Star else Icons.Default.Diamond,
                contentDescription = if (isPremium) "Pro Active" else "Upgrade to Pro",
                tint = accentColor,
                modifier = Modifier.size(15.dp),
            )
            if (showLabel) {
                Text(
                    text = if (isPremium || useShortLabel) "PRO" else "UPGRADE",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Black,
                    color = accentColor,
                    letterSpacing = 0.5.sp,
                    maxLines = 1,
                    softWrap = false,
                )
            }
        }
    }
}
