package com.dirzaaulia.footballclips.ui.adaptive

import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.windowsizeclass.ExperimentalMaterial3WindowSizeClassApi
import androidx.compose.material3.windowsizeclass.WindowWidthSizeClass
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import com.dirzaaulia.footballclips.data.local.PreferenceManager
import com.dirzaaulia.footballclips.ui.theme.FootballClipsTheme
import org.koin.compose.koinInject

val LocalIsBigScreen = compositionLocalOf { false }
val LocalWindowWidthSizeClass = compositionLocalOf { WindowWidthSizeClass.Compact }

@OptIn(ExperimentalMaterial3WindowSizeClassApi::class)
@Composable
fun App(
    initialMatchId: String? = null,
    onMatchConsumed: (() -> Unit)? = null,
) {
    val preferenceManager: PreferenceManager = koinInject()
    val isDarkMode by preferenceManager.isDarkMode.collectAsState(initial = true)

    FootballClipsTheme(darkTheme = isDarkMode) {
        Surface(
            modifier = Modifier.fillMaxSize(),
            color = MaterialTheme.colorScheme.background,
        ) {
            BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
                val sizeProfile = computeWindowSizeProfile(width = maxWidth, height = maxHeight)
                val windowWidthSizeClass = when (sizeProfile.widthClass) {
                    AppWindowWidthClass.Compact -> WindowWidthSizeClass.Compact
                    AppWindowWidthClass.Medium -> WindowWidthSizeClass.Medium
                    AppWindowWidthClass.Expanded,
                    AppWindowWidthClass.Large,
                    AppWindowWidthClass.ExtraLarge, -> WindowWidthSizeClass.Expanded
                }
                val isBigScreen = sizeProfile.widthClass >= AppWindowWidthClass.Medium

                CompositionLocalProvider(
                    LocalIsBigScreen provides isBigScreen,
                    LocalWindowWidthSizeClass provides windowWidthSizeClass,
                    LocalWindowSizeProfile provides sizeProfile,
                ) {
                    AdaptiveMatchesScaffold(
                        initialMatchId = initialMatchId,
                        onMatchConsumed = onMatchConsumed,
                    )
                    com.dirzaaulia.footballclips.ui.components.common.InAppGoalBannerOverlay()
                }
            }
        }
    }
}
