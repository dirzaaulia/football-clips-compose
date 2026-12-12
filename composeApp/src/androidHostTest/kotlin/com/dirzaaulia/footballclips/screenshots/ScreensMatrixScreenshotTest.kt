package com.dirzaaulia.footballclips.screenshots

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.grid.rememberLazyGridState
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material3.Scaffold
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.unit.dp
import com.dirzaaulia.footballclips.data.model.uniqueId
import com.dirzaaulia.footballclips.matrix.CanonicalWindowProfile
import com.dirzaaulia.footballclips.matrix.REPRESENTATIVE_SCREENSHOT_MATRIX
import kotlinx.collections.immutable.toImmutableList
import com.dirzaaulia.footballclips.matrix.UiTestFixtureFactory
import com.dirzaaulia.footballclips.ui.adaptive.AppWindowWidthClass
import com.dirzaaulia.footballclips.ui.adaptive.LocalWindowSizeProfile
import com.dirzaaulia.footballclips.ui.adaptive.WebNavigationRail
import com.dirzaaulia.footballclips.ui.components.common.FloatingPillNavigationBar
import com.dirzaaulia.footballclips.ui.home.HomeScreenShimmerLoading
import com.dirzaaulia.footballclips.ui.home.HomeScreenTopBar
import com.dirzaaulia.footballclips.ui.info.InfoScreen
import com.dirzaaulia.footballclips.ui.info.InfoSettingsPortraitLayout
import com.dirzaaulia.footballclips.ui.info.InfoSettingsUiProps
import com.dirzaaulia.footballclips.ui.score.MatchStatusFilter
import com.dirzaaulia.footballclips.ui.score.StandingsScreen
import com.dirzaaulia.footballclips.ui.score.StandingsState
import com.dirzaaulia.footballclips.ui.score.components.FixturesContentList
import com.dirzaaulia.footballclips.ui.score.components.MatchCard
import com.dirzaaulia.footballclips.ui.score.components.MatchesTopBar
import com.dirzaaulia.footballclips.ui.shorts.ShortsOverlayControls
import com.dirzaaulia.footballclips.ui.shorts.ShortsScreenShimmer
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = SCREENSHOT_QUALIFIERS)
class ScreensMatrixScreenshotTest {

    @get:Rule
    val composeRule = createComposeRule()

    @Test
    fun highlightsScreen_acrossMatrixAndFontScale200() {
        val matches = UiTestFixtureFactory.sampleMatches()
        val cases = REPRESENTATIVE_SCREENSHOT_MATRIX.map { (label, pair) ->
            val (profile, scale) = pair
            MatrixSnapshotCase("screen_highlights_$label", profile, scale) {
                val sizeProfile = LocalWindowSizeProfile.current
                AdaptiveChromePreview(useRail = sizeProfile.shouldUseNavigationRail) {
                    Scaffold(
                        topBar = {
                            HomeScreenTopBar(
                                isWeb = sizeProfile.widthClass >= AppWindowWidthClass.Medium && !sizeProfile.isLandscape,
                                isLandscape = sizeProfile.isLandscape,
                                isPremium = false,
                                onShowPaywall = {},
                            )
                        },
                    ) { innerPadding ->
                        LazyColumn(
                            modifier = Modifier.fillMaxSize().padding(innerPadding),
                            contentPadding = PaddingValues(16.dp),
                            verticalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            items(matches, key = { it.id }) { match ->
                                MatchCard(match = match, onWatchHighlightClick = {})
                            }
                        }
                    }
                }
            }
        } + MatrixSnapshotCase("screen_highlights_shimmer", CanonicalWindowProfile.COMPACT_PHONE) {
            HomeScreenShimmerLoading(isGrid = false, isLandscape = false)
        }
        captureMatrixSeries(composeRule, cases)
    }

    @Test
    fun fixturesScreen_acrossMatrixAndFontScale200() {
        val items = UiTestFixtureFactory.sampleHighlightItems()
        val comps = UiTestFixtureFactory.sampleCompetitions()
        val clubs = UiTestFixtureFactory.sampleClubs()
        val dates = UiTestFixtureFactory.sampleDates()
        val cases = REPRESENTATIVE_SCREENSHOT_MATRIX.map { (label, pair) ->
            val (profile, scale) = pair
            MatrixSnapshotCase("screen_fixtures_$label", profile, scale) {
                val sizeProfile = LocalWindowSizeProfile.current
                val isWeb = !sizeProfile.isLandscape && sizeProfile.widthDp >= 600.dp
                Column(modifier = Modifier.fillMaxSize()) {
                    MatchesTopBar(
                        isWeb = isWeb,
                        isSpoilerFreeMode = false,
                        onToggleSpoilerFree = {},
                        favoriteClubsCount = 1,
                        isMyClubsActive = false,
                        onToggleMyClubs = {},
                        onOpenMyClubsSheet = {},
                        dates = dates,
                        selectedDate = dates[1].date,
                        onDateSelected = {},
                        selectedCompetitionId = null,
                        onLeagueSelected = { _, _ -> },
                        dynamicCompetitions = comps,
                        selectedStatusFilter = MatchStatusFilter.ALL,
                    )
                    FixturesContentList(
                        isGrid = isWeb,
                        matches = items,
                        gridState = rememberLazyGridState(),
                        listState = rememberLazyListState(),
                        favoriteClubs = setOf("club_359"),
                        supportedClubs = clubs,
                        isSpoilerFreeMode = false,
                        revealedMatchIds = items.map { it.uniqueId.toLongOrNull() ?: 0L }.toSet(),
                        onRevealMatch = {},
                        onVideoClick = { _, _ -> },
                        isAdsRemoved = true,
                        dynamicCompetitions = comps,
                    )
                }
            }
        }
        captureMatrixSeries(composeRule, cases)
    }

    @Test
    fun standingsShortsAndSettingsScreens_acrossMatrix() {
        val standings = StandingsState.Success(standings = UiTestFixtureFactory.sampleStandings().toImmutableList())
        val comps = UiTestFixtureFactory.sampleCompetitions()
        val short = UiTestFixtureFactory.sampleShort()
        val cases = buildList {
            REPRESENTATIVE_SCREENSHOT_MATRIX.forEach { (label, pair) ->
                val (profile, scale) = pair
                add(MatrixSnapshotCase("screen_standings_$label", profile, scale) {
                    StandingsScreen(
                        state = standings,
                        isAdsRemoved = true,
                        selectedCompetitionId = "PL",
                        dynamicCompetitions = comps,
                        onRetry = {},
                    )
                })
                add(MatrixSnapshotCase("screen_shorts_$label", profile, scale) {
                    ShortsOverlayControls(
                        short = short,
                        isPlaying = true,
                        isMuted = false,
                        onTogglePlayPause = {},
                        onToggleMute = {},
                        onShare = {},
                        onOpenYouTube = {},
                    )
                })
                add(MatrixSnapshotCase("screen_settings_$label", profile, scale) {
                    InfoScreen()
                })
            }
            add(MatrixSnapshotCase("screen_shorts_shimmer", CanonicalWindowProfile.COMPACT_PHONE) {
                ShortsScreenShimmer()
            })
            add(MatrixSnapshotCase("screen_settings_free_compact", CanonicalWindowProfile.COMPACT_PHONE) {
                val uriHandler = LocalUriHandler.current
                InfoSettingsPortraitLayout(
                    props = InfoSettingsUiProps(
                        profile = null,
                        isPremium = false,
                        isDarkMode = true,
                        isSpoilerFree = false,
                        isMerchandiseEnabled = true,
                        favoriteCount = 2,
                        uriHandler = uriHandler,
                        onSignIn = {},
                        onSignOut = {},
                        onToggleDarkMode = {},
                        onToggleSpoilerFree = {},
                        onOpenMyClubs = {},
                        onToggleMerchandise = {},
                        onShowPaywall = {},
                    ),
                    scrollState = rememberScrollState(),
                )
            })
        }
        captureMatrixSeries(composeRule, cases)
    }

    @Composable
    private fun AdaptiveChromePreview(
        useRail: Boolean,
        content: @Composable () -> Unit,
    ) {
        Row(modifier = Modifier.fillMaxSize()) {
            if (useRail) {
                WebNavigationRail(currentDestination = null, onNavigate = {})
            }
            Box(modifier = Modifier.weight(1f).fillMaxHeight()) {
                content()
                if (!useRail) {
                    Box(
                        modifier = Modifier
                            .align(Alignment.BottomCenter)
                            .padding(bottom = 12.dp),
                    ) {
                        FloatingPillNavigationBar(currentDestination = null, onNavigate = {})
                    }
                }
            }
        }
    }
}
