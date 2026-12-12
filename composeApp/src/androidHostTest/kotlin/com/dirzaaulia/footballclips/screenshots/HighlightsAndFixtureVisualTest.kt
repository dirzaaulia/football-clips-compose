package com.dirzaaulia.footballclips.screenshots

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.unit.dp
import com.dirzaaulia.footballclips.matrix.CanonicalWindowProfile
import com.dirzaaulia.footballclips.matrix.UiTestFixtureFactory
import com.dirzaaulia.footballclips.ui.components.ad.FirstPartyFallbackAdCard
import com.dirzaaulia.footballclips.ui.components.affiliate.MatchDayProductCard
import com.dirzaaulia.footballclips.ui.components.common.GlassLogoBadge
import com.dirzaaulia.footballclips.ui.components.filter.FilterSheetContent
import com.dirzaaulia.footballclips.ui.home.ActiveMultiLeagueFilterBar
import com.dirzaaulia.footballclips.ui.home.FilterState
import com.dirzaaulia.footballclips.ui.home.LeagueFilterItem
import com.dirzaaulia.footballclips.ui.score.components.StandardMatchCard
import com.dirzaaulia.footballclips.util.GeoCountryCache
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = SCREENSHOT_QUALIFIERS)
class HighlightsAndFixtureVisualTest {

    @get:Rule
    val composeRule = createComposeRule()

    @Test
    fun activeFilterLogoStripAndSheet_darkAndLight() {
        val comps = UiTestFixtureFactory.sampleCompetitions()
        val filterState = FilterState(
            searchQuery = "Chelsea",
            selectedLeagues = setOf("Premier League", "La Liga", "UEFA Champions League"),
            availableLeagues = comps.map {
                LeagueFilterItem(name = it.name, count = 4, logo = it.getEmblemUrl(true))
            },
        )
        val cases = listOf(true, false).flatMap { isDark ->
            val themeLabel = if (isDark) "dark" else "light"
            listOf(
                MatrixSnapshotCase(
                    name = "highlights_active_logo_strip_$themeLabel",
                    profile = CanonicalWindowProfile.COMPACT_PHONE,
                    darkTheme = isDark,
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        ActiveMultiLeagueFilterBar(
                            selectedLeagues = filterState.selectedLeagues,
                            searchQuery = filterState.searchQuery,
                            onEditFilter = {},
                            onClearAll = {},
                        )
                        ActiveMultiLeagueFilterBar(
                            selectedLeagues = filterState.selectedLeagues,
                            searchQuery = "",
                            onEditFilter = {},
                            onClearAll = {},
                        )
                        ActiveMultiLeagueFilterBar(
                            selectedLeagues = emptySet(),
                            searchQuery = filterState.searchQuery,
                            onEditFilter = {},
                            onClearAll = {},
                        )
                    }
                },
                MatrixSnapshotCase(
                    name = "highlights_filter_sheet_$themeLabel",
                    profile = CanonicalWindowProfile.COMPACT_PHONE,
                    darkTheme = isDark,
                ) {
                    FilterSheetContent(
                        state = filterState,
                        isSideSheet = false,
                        onApplyFilters = { _, _ -> },
                        onDismiss = {},
                    )
                },
            )
        }
        captureMatrixSeries(composeRule, cases)
    }

    @Test
    fun upcomingFixtureAndCrestFallback_darkAndLight() {
        val upcomingMatch = UiTestFixtureFactory.sampleUpcomingMatch()
        val cases = listOf(true, false).map { isDark ->
            val themeLabel = if (isDark) "dark" else "light"
            MatrixSnapshotCase(
                name = "fixture_upcoming_and_crest_fallback_$themeLabel",
                profile = CanonicalWindowProfile.COMPACT_PHONE,
                darkTheme = isDark,
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    StandardMatchCard(match = upcomingMatch)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        GlassLogoBadge(model = null, contentDescription = "Sant Andreu", size = 44.dp)
                        GlassLogoBadge(model = "", contentDescription = "Arsenal", size = 26.dp)
                    }
                }
            }
        }
        captureMatrixSeries(composeRule, cases)
    }

    @Test
    fun shopeeFallbackCards_darkAndLight() {
        val prevCountry = GeoCountryCache.ipCountryCode
        GeoCountryCache.ipCountryCode = "ID"
        try {
            val cases = listOf(true, false).map { isDark ->
                val themeLabel = if (isDark) "dark" else "light"
                MatrixSnapshotCase(
                    name = "shopee_affiliate_fallback_$themeLabel",
                    profile = CanonicalWindowProfile.COMPACT_PHONE,
                    darkTheme = isDark,
                ) {
                    ShopeeFallbackPreviewColumn()
                }
            }
            captureMatrixSeries(composeRule, cases)
        } finally {
            GeoCountryCache.ipCountryCode = prevCountry
        }
    }
}

@Composable
private fun ShopeeFallbackPreviewColumn() {
    Column(
        modifier = Modifier.padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        FirstPartyFallbackAdCard(
            club = "Arsenal",
            isMyClubPreview = true,
            modifier = Modifier.fillMaxWidth(),
        )
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            MatchDayProductCard(
                teamName = "Arsenal",
                crestUrl = null,
                modifier = Modifier.weight(1f),
            )
            MatchDayProductCard(
                teamName = "Chelsea",
                crestUrl = null,
                modifier = Modifier.weight(1f),
            )
        }
    }
}
