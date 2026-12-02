package com.dirzaaulia.footballclips.ui.score.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.lazy.grid.LazyGridState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.dirzaaulia.footballclips.data.model.HighlightUiItem
import com.dirzaaulia.footballclips.data.model.remote.SupportedClub
import com.dirzaaulia.footballclips.ui.components.common.EmptyState
import com.dirzaaulia.footballclips.ui.score.FixturesViewModel
import com.dirzaaulia.footballclips.ui.score.ScoreState
import com.dirzaaulia.footballclips.ui.score.getMatches
import com.dirzaaulia.footballclips.ui.score.selectCompetition

@Composable
internal fun FixturesLandscapeGrid(
    uiState: ScoreState,
    favoriteClubs: Set<String>,
    supportedClubs: List<SupportedClub>,
    isSpoilerFreeMode: Boolean,
    revealedMatchIds: Set<Long>,
    gridState: LazyGridState,
    viewModel: FixturesViewModel,
    onRevealMatch: (Long) -> Unit,
    onVideoClick: (HighlightUiItem, (Boolean) -> Unit) -> Unit,
    modifier: Modifier = Modifier,
) {
    val selectedCompetitionId by viewModel.selectedCompetitionId.collectAsStateWithLifecycle()
    Box(modifier = modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        when (uiState) {
            is ScoreState.Loading -> FixturesListSkeleton(modifier = Modifier.fillMaxSize())
            is ScoreState.Error -> EmptyState(
                title = "Failed to Load Matches",
                description = uiState.message,
                onActionClick = { viewModel.getMatches() },
                actionText = "Try Again",
            )
            is ScoreState.Success -> {
                if (uiState.matches.isEmpty()) {
                    EmptyState(
                        title = "No Matches Scheduled",
                        description = "Try selecting a different date or competition.",
                    )
                } else {
                    FixturesLandscapeSplitContent(
                        matches = uiState.matches,
                        isAdsRemoved = uiState.isAdsRemoved,
                        favoriteClubs = favoriteClubs,
                        supportedClubs = supportedClubs,
                        isSpoilerFreeMode = isSpoilerFreeMode,
                        revealedMatchIds = revealedMatchIds,
                        selectedCompetitionId = selectedCompetitionId,
                        onSelectCompetition = { viewModel.selectCompetition(it) },
                        onToggleFilters = { viewModel.toggleFiltersExpanded() },
                        onVideoClick = onVideoClick,
                    )
                }
            }
        }
    }
}

@Composable
private fun FixturesLandscapeSplitContent(
    matches: List<HighlightUiItem>,
    isAdsRemoved: Boolean,
    favoriteClubs: Set<String>,
    supportedClubs: List<SupportedClub>,
    isSpoilerFreeMode: Boolean,
    revealedMatchIds: Set<Long>,
    selectedCompetitionId: String?,
    onSelectCompetition: (String?) -> Unit,
    onToggleFilters: () -> Unit,
    onVideoClick: (HighlightUiItem, (Boolean) -> Unit) -> Unit,
) {
    val liveItems = matches.filter { (it as? HighlightUiItem.OracleMatch)?.match?.isLive == true }
    val regularItems = matches.filter { (it as? HighlightUiItem.OracleMatch)?.match?.isLive != true }

    Row(modifier = Modifier.fillMaxSize(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        FixturesLiveOrLeaguePane(
            liveItems = liveItems,
            regularItems = regularItems,
            favoriteClubs = favoriteClubs,
            supportedClubs = supportedClubs,
            onSelectCompetition = onSelectCompetition,
            onVideoClick = onVideoClick,
            modifier = Modifier.weight(0.48f),
        )
        FixturesFeedRightPane(
            regularItems = regularItems,
            isAdsRemoved = isAdsRemoved,
            favoriteClubs = favoriteClubs,
            supportedClubs = supportedClubs,
            isSpoilerFreeMode = isSpoilerFreeMode,
            revealedMatchIds = revealedMatchIds,
            selectedCompetitionId = selectedCompetitionId,
            onToggleFilters = onToggleFilters,
            onVideoClick = onVideoClick,
            modifier = Modifier.weight(0.52f),
        )
    }
}
