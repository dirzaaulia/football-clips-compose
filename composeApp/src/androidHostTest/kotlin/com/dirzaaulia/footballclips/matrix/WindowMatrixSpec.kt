package com.dirzaaulia.footballclips.matrix

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Surface
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.windowsizeclass.ExperimentalMaterial3WindowSizeClassApi
import androidx.compose.material3.windowsizeclass.WindowWidthSizeClass
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.DeviceConfigurationOverride
import androidx.compose.ui.test.FontScale
import androidx.compose.ui.test.ForcedSize
import androidx.compose.ui.test.then
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.DpSize
import androidx.compose.ui.unit.dp
import com.dirzaaulia.footballclips.ui.adaptive.AppWindowHeightClass
import com.dirzaaulia.footballclips.ui.adaptive.AppWindowWidthClass
import com.dirzaaulia.footballclips.ui.adaptive.LocalIsBigScreen
import com.dirzaaulia.footballclips.ui.adaptive.LocalWindowSizeProfile
import com.dirzaaulia.footballclips.ui.adaptive.LocalWindowWidthSizeClass
import com.dirzaaulia.footballclips.ui.adaptive.computeWindowSizeProfile
import com.dirzaaulia.footballclips.ui.theme.FootballClipsTheme

enum class CanonicalWindowProfile(
    val widthDp: Dp,
    val heightDp: Dp,
    val expectedWidth: AppWindowWidthClass,
    val expectedHeight: AppWindowHeightClass,
    val expectedNavRail: Boolean,
    val expectedSideSheet: Boolean,
) {
    COMPACT_PHONE(360.dp, 800.dp, AppWindowWidthClass.Compact, AppWindowHeightClass.Medium, false, false),
    FLAGSHIP_TALL_PHONE(412.dp, 915.dp, AppWindowWidthClass.Compact, AppWindowHeightClass.Expanded, false, false),
    FOLD_COVER(344.dp, 882.dp, AppWindowWidthClass.Compact, AppWindowHeightClass.Medium, false, false),
    FLIP_OUTER_COVER(300.dp, 320.dp, AppWindowWidthClass.Compact, AppWindowHeightClass.Compact, false, false),
    SPLIT_SCREEN_NARROW(320.dp, 700.dp, AppWindowWidthClass.Compact, AppWindowHeightClass.Medium, false, false),
    PHONE_LANDSCAPE(844.dp, 390.dp, AppWindowWidthClass.Expanded, AppWindowHeightClass.Compact, true, true),
    DESKTOP_FREEFORM_SMALL(500.dp, 600.dp, AppWindowWidthClass.Compact, AppWindowHeightClass.Medium, false, false),
    UNFOLDED_FOLDABLE(717.dp, 841.dp, AppWindowWidthClass.Medium, AppWindowHeightClass.Medium, true, true),
    TABLET_PORTRAIT(768.dp, 1024.dp, AppWindowWidthClass.Medium, AppWindowHeightClass.Expanded, true, true),
    TABLET_LANDSCAPE(1024.dp, 768.dp, AppWindowWidthClass.Expanded, AppWindowHeightClass.Medium, true, true),
    LARGE_TABLET_LAPTOP(1280.dp, 800.dp, AppWindowWidthClass.Large, AppWindowHeightClass.Medium, true, true),
    DESKTOP_EXTRA_LARGE(1600.dp, 900.dp, AppWindowWidthClass.ExtraLarge, AppWindowHeightClass.Expanded, true, true),
}

val REPRESENTATIVE_SCREENSHOT_MATRIX: List<Pair<String, Pair<CanonicalWindowProfile, Float>>> = listOf(
    "CompactPhone_360x800" to (CanonicalWindowProfile.COMPACT_PHONE to 1.0f),
    "SplitScreen_320x700" to (CanonicalWindowProfile.SPLIT_SCREEN_NARROW to 1.0f),
    "FlipCover_300x320" to (CanonicalWindowProfile.FLIP_OUTER_COVER to 1.0f),
    "PhoneLandscape_844x390" to (CanonicalWindowProfile.PHONE_LANDSCAPE to 1.0f),
    "UnfoldedFoldable_717x841" to (CanonicalWindowProfile.UNFOLDED_FOLDABLE to 1.0f),
    "TabletLandscape_1024x768" to (CanonicalWindowProfile.TABLET_LANDSCAPE to 1.0f),
    "LargeTablet_1280x800" to (CanonicalWindowProfile.LARGE_TABLET_LAPTOP to 1.0f),
    "DesktopXLarge_1600x900" to (CanonicalWindowProfile.DESKTOP_EXTRA_LARGE to 1.0f),
    "CompactPhone_FontScale200" to (CanonicalWindowProfile.COMPACT_PHONE to 2.0f),
)

@OptIn(ExperimentalMaterial3WindowSizeClassApi::class)
@Composable
fun MatrixTestHost(
    profile: CanonicalWindowProfile,
    fontScale: Float = 1.0f,
    darkTheme: Boolean = true,
    inspectionMode: Boolean = false,
    content: @Composable () -> Unit,
) {
    DeviceConfigurationOverride(
        DeviceConfigurationOverride.ForcedSize(DpSize(profile.widthDp, profile.heightDp)) then
            DeviceConfigurationOverride.FontScale(fontScale),
    ) {
        FootballClipsTheme(darkTheme = darkTheme) {
            Surface(
                modifier = Modifier.fillMaxSize().testTag("snapshot_root"),
                color = MaterialTheme.colorScheme.background,
            ) {
                BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
                    val sizeProfile = computeWindowSizeProfile(maxWidth, maxHeight)
                    val legacyWidthClass = when (sizeProfile.widthClass) {
                        AppWindowWidthClass.Compact -> WindowWidthSizeClass.Compact
                        AppWindowWidthClass.Medium -> WindowWidthSizeClass.Medium
                        AppWindowWidthClass.Expanded,
                        AppWindowWidthClass.Large,
                        AppWindowWidthClass.ExtraLarge, -> WindowWidthSizeClass.Expanded
                    }
                    CompositionLocalProvider(
                        LocalWindowSizeProfile provides sizeProfile,
                        LocalIsBigScreen provides (sizeProfile.widthClass >= AppWindowWidthClass.Medium),
                        LocalWindowWidthSizeClass provides legacyWidthClass,
                        LocalInspectionMode provides inspectionMode,
                    ) {
                        Box(modifier = Modifier.fillMaxSize()) {
                            content()
                        }
                    }
                }
            }
        }
    }
}
