package com.dirzaaulia.footballclips.ui.score.components

import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.core.updateTransition
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.KeyboardArrowUp
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Popup
import androidx.compose.ui.window.PopupProperties

@Composable
fun FixturesExpressiveFabMenu(
    isScrolled: Boolean,
    hasActiveFilters: Boolean,
    isFilterSheetOpen: Boolean,
    onScrollToTop: () -> Unit,
    onToggleFilterSheet: () -> Unit,
    modifier: Modifier = Modifier,
    actionsContentDescription: String = "Fixtures Actions",
) {
    var expanded by remember { mutableStateOf(false) }
    val transition = updateTransition(targetState = expanded, label = "fixturesExpressiveFab")
    val iconRotation by transition.animateFloat(
        transitionSpec = { spring(dampingRatio = 0.68f, stiffness = 420f) },
        label = "fabIconRotation",
    ) { if (it) 90f else 0f }
    val anchorScale by transition.animateFloat(
        transitionSpec = { spring(dampingRatio = 0.65f, stiffness = 450f) },
        label = "fabAnchorScale",
    ) { if (it) 0.94f else 1f }
    Box(modifier = modifier, contentAlignment = Alignment.BottomEnd) {
        if (expanded) {
            ExpressiveFabMenuPopup(
                transition, isScrolled, hasActiveFilters, isFilterSheetOpen,
                onDismiss = { expanded = false },
                onScrollToTop = { expanded = false; onScrollToTop() },
                onToggleFilterSheet = { expanded = false; onToggleFilterSheet() },
            )
        }
        ExpressiveFabAnchor(expanded, hasActiveFilters, iconRotation, anchorScale, actionsContentDescription) {
            expanded = !expanded
        }
    }
}

@Composable
private fun ExpressiveFabAnchor(
    expanded: Boolean,
    hasActiveFilters: Boolean,
    iconRotation: Float,
    anchorScale: Float,
    actionsContentDescription: String,
    onClick: () -> Unit,
) {
    Surface(
        onClick = onClick,
        modifier = Modifier.size(60.dp).scale(anchorScale),
        shape = RoundedCornerShape(if (expanded) 20.dp else 30.dp),
        color = if (expanded) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.surface.copy(alpha = 0.9f),
        tonalElevation = 8.dp,
        shadowElevation = 12.dp,
        border = BorderStroke(
            width = 1.dp,
            color = if (expanded) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.45f),
        ),
    ) {
        Box(contentAlignment = Alignment.Center) {
            Icon(
                imageVector = if (expanded) Icons.Rounded.Close else Icons.Rounded.Tune,
                contentDescription = if (expanded) "Close Actions" else actionsContentDescription,
                tint = if (expanded) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.primary,
                modifier = Modifier.size(26.dp).rotate(iconRotation),
            )
            if (hasActiveFilters && !expanded) {
                Box(
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(12.dp)
                        .size(8.dp)
                        .clip(CircleShape)
                        .background(MaterialTheme.colorScheme.primary),
                )
            }
        }
    }
}

@Composable
private fun ExpressiveFabMenuPopup(
    transition: androidx.compose.animation.core.Transition<Boolean>,
    isScrolled: Boolean,
    hasActiveFilters: Boolean,
    isFilterSheetOpen: Boolean,
    onDismiss: () -> Unit,
    onScrollToTop: () -> Unit,
    onToggleFilterSheet: () -> Unit,
) {
    val yOffsetPx = -with(LocalDensity.current) { 72.dp.roundToPx() }
    val filterLabel = if (isFilterSheetOpen) "Hide Filters" else if (hasActiveFilters) "Filters (Active)" else "Show Filters"
    Popup(
        alignment = Alignment.BottomEnd,
        offset = IntOffset(0, yOffsetPx),
        onDismissRequest = onDismiss,
        properties = PopupProperties(focusable = true),
    ) {
        Column(
            horizontalAlignment = Alignment.End,
            verticalArrangement = Arrangement.spacedBy(10.dp),
            modifier = Modifier.padding(bottom = 4.dp),
        ) {
            if (isScrolled) {
                ExpressiveFabMenuItem(transition, 45, Icons.Rounded.KeyboardArrowUp, "Scroll to Top", false, onScrollToTop)
            }
            ExpressiveFabMenuItem(transition, 0, Icons.Rounded.Tune, filterLabel, hasActiveFilters || isFilterSheetOpen, onToggleFilterSheet)
        }
    }
}

@Composable
private fun ExpressiveFabMenuItem(
    transition: androidx.compose.animation.core.Transition<Boolean>,
    staggerDelayMs: Int,
    icon: ImageVector,
    label: String,
    highlighted: Boolean,
    onClick: () -> Unit,
) {
    val progress by transition.animateFloat(
        transitionSpec = {
            if (targetState) spring(Spring.DampingRatioMediumBouncy, 380f) else tween(140)
        },
        label = "menuItemProgress_$label",
    ) { open -> if (open) 1f else 0f }
    val shiftY = ((1f - progress) * 28f + staggerDelayMs * (1f - progress) * 0.25f).dp
    val scale = 0.82f + (0.18f * progress)
    ExpressiveFabMenuItemSurface(icon, label, highlighted, shiftY, scale, progress, onClick)
}

@Composable
private fun ExpressiveFabMenuItemSurface(
    icon: ImageVector,
    label: String,
    highlighted: Boolean,
    shiftY: androidx.compose.ui.unit.Dp,
    scale: Float,
    progress: Float,
    onClick: () -> Unit,
) {
    val contentColor = if (highlighted) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(22.dp),
        color = if (highlighted) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surfaceContainerHigh,
        tonalElevation = 6.dp,
        shadowElevation = 10.dp,
        border = BorderStroke(1.dp, if (highlighted) MaterialTheme.colorScheme.primary.copy(alpha = 0.6f) else MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.45f)),
        modifier = Modifier.offset { IntOffset(0, shiftY.roundToPx()) }.scale(scale).alpha(progress.coerceIn(0f, 1f)),
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            modifier = Modifier.padding(horizontal = 16.dp, vertical = 12.dp),
        ) {
            Icon(icon, contentDescription = label, tint = contentColor, modifier = Modifier.size(20.dp))
            Text(label, style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Bold, color = contentColor)
        }
    }
}
