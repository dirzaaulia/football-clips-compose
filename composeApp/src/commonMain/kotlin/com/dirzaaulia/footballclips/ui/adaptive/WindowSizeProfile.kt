package com.dirzaaulia.footballclips.ui.adaptive

import androidx.compose.runtime.Immutable
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/**
 * Official Google Android 17 (2026) width window size breakpoints.
 */
enum class AppWindowWidthClass {
    Compact,
    Medium,
    Expanded,
    Large,
    ExtraLarge,
}

/**
 * Official Google Android 17 (2026) height window size breakpoints.
 */
enum class AppWindowHeightClass {
    Compact,
    Medium,
    Expanded,
}

/**
 * Window-centric adaptive profile computed from current window bounds rather than device hardware.
 */
@Immutable
data class WindowSizeProfile(
    val widthDp: Dp,
    val heightDp: Dp,
    val widthClass: AppWindowWidthClass,
    val heightClass: AppWindowHeightClass,
) {
    val isCompactHeight: Boolean
        get() = heightClass == AppWindowHeightClass.Compact

    val isLandscape: Boolean
        get() = isCompactHeight && widthDp >= 480.dp

    val shouldUseNavigationRail: Boolean
        get() = widthClass >= AppWindowWidthClass.Medium || isLandscape

    val shouldUseSideSheet: Boolean
        get() = widthClass >= AppWindowWidthClass.Medium

    val isExtraLarge: Boolean
        get() = widthClass == AppWindowWidthClass.ExtraLarge
}

/**
 * Computes [WindowSizeProfile] from [width] and [height] using Android 17 official breakpoints.
 */
fun computeWindowSizeProfile(
    width: Dp,
    height: Dp,
): WindowSizeProfile {
    val widthClass = when {
        width < 600.dp -> AppWindowWidthClass.Compact
        width < 840.dp -> AppWindowWidthClass.Medium
        width < 1200.dp -> AppWindowWidthClass.Expanded
        width < 1600.dp -> AppWindowWidthClass.Large
        else -> AppWindowWidthClass.ExtraLarge
    }
    val heightClass = when {
        height < 480.dp -> AppWindowHeightClass.Compact
        height < 900.dp -> AppWindowHeightClass.Medium
        else -> AppWindowHeightClass.Expanded
    }
    return WindowSizeProfile(
        widthDp = width,
        heightDp = height,
        widthClass = widthClass,
        heightClass = heightClass,
    )
}

val LocalWindowSizeProfile = compositionLocalOf {
    computeWindowSizeProfile(width = 360.dp, height = 800.dp)
}
