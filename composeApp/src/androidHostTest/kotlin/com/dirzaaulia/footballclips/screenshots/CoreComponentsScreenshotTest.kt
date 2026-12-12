package com.dirzaaulia.footballclips.screenshots

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.Text
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.unit.dp
import com.dirzaaulia.footballclips.matrix.CanonicalWindowProfile
import com.dirzaaulia.footballclips.matrix.UiTestFixtureFactory
import com.dirzaaulia.footballclips.ui.adaptive.WebNavigationRail
import com.dirzaaulia.footballclips.ui.components.common.FloatingPillNavigationBar
import com.dirzaaulia.footballclips.ui.components.filter.LeagueDropdownSelector
import com.dirzaaulia.footballclips.ui.info.CollapsibleInfoCard
import com.dirzaaulia.footballclips.ui.info.ExpressiveSupportCard
import com.dirzaaulia.footballclips.ui.score.MatchStatusFilter
import com.dirzaaulia.footballclips.ui.score.companion.PitchRadarDeck
import com.dirzaaulia.footballclips.ui.score.components.FixturesListSkeleton
import com.dirzaaulia.footballclips.ui.score.components.MatchCard
import com.dirzaaulia.footballclips.ui.score.components.MatchesTopBarFilters
import com.dirzaaulia.footballclips.ui.score.components.StandingsTableSkeleton
import com.dirzaaulia.footballclips.ui.score.components.StandardMatchCard
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = SCREENSHOT_QUALIFIERS)
class CoreComponentsScreenshotTest {

    @get:Rule
    val composeRule = createComposeRule()

    private val componentMatrix = listOf(
        "Compact_360" to (CanonicalWindowProfile.COMPACT_PHONE to 1.0f),
        "Medium_717" to (CanonicalWindowProfile.UNFOLDED_FOLDABLE to 1.0f),
        "Large_1280" to (CanonicalWindowProfile.LARGE_TABLET_LAPTOP to 1.0f),
        "Compact_FontScale200" to (CanonicalWindowProfile.COMPACT_PHONE to 2.0f),
    )

    @Test
    fun cardsFiltersAndNavComponents_acrossMatrix() {
        val highlightMatch = UiTestFixtureFactory.sampleFinishedHighlightMatch()
        val liveMatch = UiTestFixtureFactory.sampleLiveMatch()
        val comps = UiTestFixtureFactory.sampleCompetitions()
        val dates = UiTestFixtureFactory.sampleDates()
        val cases = buildList {
            componentMatrix.forEach { (label, pair) ->
                val (profile, scale) = pair
                add(MatrixSnapshotCase("comp_cards_$label", profile, scale) {
                    Column(modifier = Modifier.padding(12.dp)) {
                        MatchCard(match = highlightMatch, onWatchHighlightClick = {})
                        StandardMatchCard(match = liveMatch, isFavorite = true)
                        StandardMatchCard(match = highlightMatch, isSpoilerFree = true, isRevealed = false)
                    }
                })
                add(MatrixSnapshotCase("comp_filters_$label", profile, scale) {
                    Column(modifier = Modifier.padding(12.dp)) {
                        MatchesTopBarFilters(
                            isWeb = profile.widthDp >= 600.dp,
                            isFiltersExpanded = true,
                            horizontalPadding = 12.dp,
                            dates = dates,
                            selectedDate = dates[1].date,
                            onDateSelected = {},
                            isMyClubsActive = false,
                            favoriteClubsCount = 2,
                            onOpenMyClubsSheet = {},
                            onToggleMyClubs = {},
                            isLiveOnlyActive = true,
                            liveMatchCount = 3,
                            selectedCompetitionId = "PL",
                            onLeagueSelected = { _, _ -> },
                            dynamicCompetitions = comps,
                            selectedStatusFilter = MatchStatusFilter.ALL,
                        )
                        LeagueDropdownSelector(
                            selectedCompetitionId = "PL",
                            onLeagueSelected = { _, _ -> },
                            dynamicCompetitions = comps,
                        )
                    }
                })
                add(MatrixSnapshotCase("comp_settings_cards_$label", profile, scale) {
                    Column(modifier = Modifier.padding(12.dp)) {
                        CollapsibleInfoCard(title = "About Football Highlights & Clips", icon = Icons.Default.Info, initialExpanded = true) {
                            Text("Obsidian + Volt Lime theme verified card body.")
                        }
                        ExpressiveSupportCard(
                            title = "Rate & Support",
                            subtitle = "Help grow independent football tools",
                            icon = Icons.Default.Star,
                            onClick = {},
                        )
                    }
                })
            }
        }
        captureMatrixSeries(composeRule, cases)
    }

    @Test
    fun navigationPitchAndSkeletons_acrossMatrix() {
        val plays = UiTestFixtureFactory.samplePitchPlays()
        captureMatrixSeries(
            composeRule,
            listOf(
                MatrixSnapshotCase("comp_floating_pill_compact", CanonicalWindowProfile.COMPACT_PHONE) {
                    Box(modifier = Modifier.padding(16.dp)) {
                        FloatingPillNavigationBar(currentDestination = null, onNavigate = {}, hasLiveMatch = true)
                    }
                },
                MatrixSnapshotCase("comp_nav_rail_expanded", CanonicalWindowProfile.TABLET_LANDSCAPE) {
                    WebNavigationRail(
                        currentDestination = null,
                        onNavigate = {},
                        favoriteClubsCount = 3,
                        isSpoilerFree = true,
                        isPremium = false,
                    )
                },
                MatrixSnapshotCase("comp_pitch_radar_compact", CanonicalWindowProfile.COMPACT_PHONE) {
                    Box(modifier = Modifier.padding(12.dp)) {
                        PitchRadarDeck(plays = plays)
                    }
                },
                MatrixSnapshotCase("comp_pitch_radar_large", CanonicalWindowProfile.LARGE_TABLET_LAPTOP) {
                    Box(modifier = Modifier.padding(16.dp)) {
                        PitchRadarDeck(plays = plays)
                    }
                },
                MatrixSnapshotCase("comp_skeletons_compact", CanonicalWindowProfile.COMPACT_PHONE) {
                    Column(modifier = Modifier.padding(12.dp)) {
                        Box(modifier = Modifier.weight(1f)) {
                            StandingsTableSkeleton()
                        }
                        Box(modifier = Modifier.weight(1f)) {
                            FixturesListSkeleton()
                        }
                    }
                },
            ),
        )
    }
}
