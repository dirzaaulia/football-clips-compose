package com.dirzaaulia.footballclips.ui.score.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.FilterList
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.data.model.HighlightUiItem
import com.dirzaaulia.footballclips.data.model.remote.SupportedClub
import com.dirzaaulia.footballclips.data.model.remote.isMatchForFavoriteClubs
import com.dirzaaulia.footballclips.data.model.uniqueId
import com.dirzaaulia.footballclips.ui.components.ad.BannerAdItem
import com.dirzaaulia.footballclips.ui.components.common.GlassLogoBadge

@Composable
internal fun FixturesLiveOrLeaguePane(
    liveItems: List<HighlightUiItem>,
    regularItems: List<HighlightUiItem>,
    favoriteClubs: Set<String>,
    supportedClubs: List<SupportedClub>,
    onSelectCompetition: (String?) -> Unit,
    onVideoClick: (HighlightUiItem, (Boolean) -> Unit) -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(modifier = modifier.fillMaxHeight(), verticalArrangement = Arrangement.Top) {
        FixturesPaneHeader(liveCount = liveItems.size)
        if (liveItems.isNotEmpty()) {
            val liveGrouped = liveItems
                .filterIsInstance<HighlightUiItem.OracleMatch>()
                .groupBy { it.match.competitionName.ifBlank { it.match.competitionId } }
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                verticalArrangement = Arrangement.spacedBy(10.dp),
                contentPadding = PaddingValues(bottom = 60.dp),
            ) {
                liveGrouped.forEach { (compName, items) ->
                    item(key = "header_$compName") {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(top = 4.dp, bottom = 2.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            GlassLogoBadge(
                                logoUrl = items.first().match.leagueEmblemUrl,
                                contentDescription = compName,
                                size = 18.dp,
                                padding = 1.dp,
                            )
                            Text(
                                text = compName,
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.onSurface,
                            )
                        }
                    }
                    items(items, key = { it.uniqueId }) { item ->
                        val isFav = item.match.isMatchForFavoriteClubs(favoriteClubs, supportedClubs)
                        HeroLiveMatchCard(
                            match = item.match,
                            isFavorite = isFav,
                            onWatchClick = { onVideoClick(item) { } },
                        )
                    }
                }
            }
        } else {
            val groupedByLeague = regularItems
                .filterIsInstance<HighlightUiItem.OracleMatch>()
                .groupBy { it.match.competitionName }
            LandscapeLeagueGrid(
                groupedByLeague = groupedByLeague,
                onCompetitionSelected = onSelectCompetition,
            )
        }
    }
}

@Composable
private fun FixturesPaneHeader(liveCount: Int) {
    val hasLive = liveCount > 0
    val accent = if (hasLive) Color(0xFFEF4444) else MaterialTheme.colorScheme.primary
    Row(
        modifier = Modifier.fillMaxWidth().padding(bottom = 8.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Box(modifier = Modifier.size(8.dp).clip(CircleShape).background(accent))
            Text(
                text = if (hasLive) "LIVE MATCH CENTRE" else "COMPETITIONS & LEAGUES",
                style = MaterialTheme.typography.labelMedium,
                fontWeight = FontWeight.Black,
                letterSpacing = 0.5.sp,
                color = accent,
            )
        }
        if (hasLive) {
            Text(
                text = "$liveCount In-Play",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}

@Composable
internal fun FixturesFeedRightPane(
    regularItems: List<HighlightUiItem>,
    isAdsRemoved: Boolean,
    favoriteClubs: Set<String>,
    supportedClubs: List<SupportedClub>,
    isSpoilerFreeMode: Boolean,
    revealedMatchIds: Set<Long>,
    selectedCompetitionId: String?,
    onToggleFilters: () -> Unit,
    onVideoClick: (HighlightUiItem, (Boolean) -> Unit) -> Unit,
    modifier: Modifier = Modifier,
) {
    Box(modifier = modifier.fillMaxHeight()) {
        Column(modifier = Modifier.fillMaxSize()) {
            Text(
                text = "FIXTURES FEED",
                style = MaterialTheme.typography.labelMedium,
                fontWeight = FontWeight.Black,
                letterSpacing = 0.5.sp,
                color = MaterialTheme.colorScheme.primary,
                modifier = Modifier.padding(bottom = 8.dp),
            )
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                verticalArrangement = Arrangement.spacedBy(10.dp),
                contentPadding = PaddingValues(bottom = 70.dp),
            ) {
                items(regularItems, key = { it.uniqueId }) { item ->
                    when (item) {
                        is HighlightUiItem.OracleMatch -> StandardMatchCard(
                            match = item.match,
                            showCompetitionHeader = selectedCompetitionId.isNullOrEmpty(),
                            isSpoilerFree = isSpoilerFreeMode,
                            isRevealed = revealedMatchIds.contains(item.match.id),
                            isFavorite = item.match.isMatchForFavoriteClubs(favoriteClubs, supportedClubs),
                            onRevealClick = { onVideoClick(item) { } },
                            onWatchHighlightClick = { onVideoClick(item) { } },
                        )
                        is HighlightUiItem.BannerAd -> if (!isAdsRemoved) BannerAdItem()
                    }
                }
            }
        }
        FloatingActionButton(
            onClick = onToggleFilters,
            containerColor = MaterialTheme.colorScheme.primary,
            contentColor = MaterialTheme.colorScheme.onPrimary,
            modifier = Modifier.align(Alignment.BottomEnd).padding(bottom = 12.dp, end = 4.dp),
            shape = RoundedCornerShape(24.dp),
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp),
            ) {
                Icon(
                    imageVector = Icons.Default.FilterList,
                    contentDescription = "Filter Matches",
                    modifier = Modifier.size(18.dp),
                )
                Text(
                    text = "Filter Matches",
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = FontWeight.Bold,
                )
            }
        }
    }
}
