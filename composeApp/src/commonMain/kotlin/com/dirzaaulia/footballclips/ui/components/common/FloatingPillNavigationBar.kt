package com.dirzaaulia.footballclips.ui.components.common

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavDestination
import androidx.navigation.NavDestination.Companion.hierarchy
import com.dirzaaulia.footballclips.ui.adaptive.LocalWindowSizeProfile
import com.dirzaaulia.footballclips.ui.navigation.NavDestination as AppNavDestination
import com.dirzaaulia.footballclips.ui.navigation.bottomNavItems

@Composable
fun FloatingPillNavigationBar(
    currentDestination: NavDestination?,
    onNavigate: (String) -> Unit,
    hasLiveMatch: Boolean = false,
    items: List<AppNavDestination> = bottomNavItems,
    modifier: Modifier = Modifier,
) {
    val isCompactPill = LocalWindowSizeProfile.current.widthDp < 340.dp ||
        LocalDensity.current.fontScale >= 1.5f

    Surface(
        modifier = modifier.heightIn(min = 60.dp),
        shape = RoundedCornerShape(32.dp),
        color = MaterialTheme.colorScheme.surface.copy(alpha = 0.85f),
        tonalElevation = 8.dp,
        shadowElevation = 12.dp,
        border = BorderStroke(
            0.5.dp,
            MaterialTheme.colorScheme.outline,
        ),
    ) {
        Row(
            modifier = Modifier.padding(
                horizontal = if (isCompactPill) 10.dp else 16.dp,
                vertical = 6.dp,
            ),
            horizontalArrangement = Arrangement.spacedBy(if (isCompactPill) 8.dp else 16.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            items.forEach { screen ->
                val selected = currentDestination?.hierarchy?.any { it.route == screen.route } == true

                PillNavItem(
                    screen = screen,
                    selected = selected,
                    hasLiveMatch = hasLiveMatch && screen == AppNavDestination.Fixtures,
                    isCompactPill = isCompactPill,
                    onClick = { onNavigate(screen.route) },
                )
            }
        }
    }
}

@Composable
private fun PillNavItem(
    screen: AppNavDestination,
    selected: Boolean,
    hasLiveMatch: Boolean = false,
    isCompactPill: Boolean = false,
    onClick: () -> Unit,
) {
    val scale by animateFloatAsState(
        targetValue = if (selected) 1.15f else 1f,
        animationSpec = spring(dampingRatio = Spring.DampingRatioMediumBouncy),
        label = "scale",
    )

    val iconColor by animateColorAsState(
        targetValue = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
        label = "color",
    )

    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(16.dp))
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                onClick = onClick,
            )
            .padding(
                horizontal = if (isCompactPill) 8.dp else 12.dp,
                vertical = 6.dp,
            ),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier.scale(scale),
        ) {
            Box(contentAlignment = Alignment.TopEnd) {
                Icon(
                    imageVector = screen.icon,
                    contentDescription = screen.title,
                    tint = iconColor,
                    modifier = Modifier.size(24.dp),
                )

                if (hasLiveMatch) {
                    Box(
                        modifier = Modifier
                            .offset(x = 3.dp, y = (-1).dp)
                            .size(7.dp)
                            .clip(CircleShape)
                            .background(Color(0xFFFF3B30)),
                    )
                }
            }

            if (selected) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.padding(top = 2.dp),
                ) {
                    if (hasLiveMatch) {
                        Box(
                            modifier = Modifier
                                .size(5.dp)
                                .clip(CircleShape)
                                .background(Color(0xFFFF3B30)),
                        )
                        Spacer(Modifier.width(3.dp))
                    }
                    Text(
                        text = screen.title,
                        style = MaterialTheme.typography.labelSmall,
                        color = iconColor,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        softWrap = false,
                    )
                }
            }
        }
    }
}
