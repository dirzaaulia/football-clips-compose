package com.dirzaaulia.footballclips.ui.components.player

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SecondaryTabRow
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.dirzaaulia.footballclips.data.model.remote.MatchTacticsDto
import com.dirzaaulia.footballclips.data.model.remote.PlayerRatingDto
import com.dirzaaulia.footballclips.domain.model.Match
import com.dirzaaulia.footballclips.domain.model.StarterPlayer
import com.dirzaaulia.footballclips.ui.score.companion.PitchRatingPill
import com.dirzaaulia.footballclips.util.toLegibleColor

@Composable
internal fun TacticalLineupsTab(
    match: Match,
    tactics: MatchTacticsDto? = null,
) {
    val homeForm = match.formations?.home
    val awayForm = match.formations?.away
    val homeColor = (homeForm?.color ?: match.homeColor).toLegibleColor(Color(0xFF7098F8))
    val awayColor = (awayForm?.color ?: match.awayColor).toLegibleColor(Color(0xFF4FC3F7))
    var selectedTeamTab by rememberSaveable(match.id) { mutableStateOf(0) }

    Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        FormationSummaryHeader(
            homeTeam = match.homeTeamName,
            homeFormation = homeForm?.formation,
            awayTeam = match.awayTeamName,
            awayFormation = awayForm?.formation,
            homeColor = homeColor,
            awayColor = awayColor,
        )
        LineupsTeamTabRow(
            homeTeam = match.homeTeamName,
            awayTeam = match.awayTeamName,
            homeColor = homeColor,
            awayColor = awayColor,
            selectedTab = selectedTeamTab,
            onSelectTab = { selectedTeamTab = it },
        )
        val isHome = selectedTeamTab == 0
        val activeStarters = if (isHome) homeForm?.starters.orEmpty() else awayForm?.starters.orEmpty()
        if (activeStarters.isEmpty()) {
            Text(
                text = "Starting XI lineup not yet officially confirmed.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(vertical = 12.dp),
            )
        } else {
            val activeColor = if (isHome) homeColor else awayColor
            val sideKey = if (isHome) "home" else "away"
            val ratings = tactics?.playerRatings?.filter { it.side == sideKey }.orEmpty()
            TacticalPitchView(
                formation = if (isHome) homeForm?.formation else awayForm?.formation,
                starters = activeStarters,
                isHome = isHome,
                teamColor = activeColor,
            )
            Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                activeStarters.forEach { player ->
                    val rating = findStarterRating(player = player, ratings = ratings)
                    PlayerRowItem(player = player, rating = rating)
                }
            }
        }
    }
}

@Composable
private fun FormationSummaryHeader(
    homeTeam: String,
    homeFormation: String?,
    awayTeam: String,
    awayFormation: String?,
    homeColor: Color,
    awayColor: Color,
) {
    Surface(
        color = MaterialTheme.colorScheme.surfaceContainerHigh,
        shape = RoundedCornerShape(8.dp),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(text = "$homeTeam: ${homeFormation ?: "N/A"}", style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, color = homeColor, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
            Text(text = "vs", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(horizontal = 6.dp))
            Text(text = "$awayTeam: ${awayFormation ?: "N/A"}", style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, color = awayColor, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}

@Composable
private fun LineupsTeamTabRow(
    homeTeam: String,
    awayTeam: String,
    homeColor: Color,
    awayColor: Color,
    selectedTab: Int,
    onSelectTab: (Int) -> Unit,
) {
    SecondaryTabRow(selectedTabIndex = selectedTab, containerColor = Color.Transparent, divider = {}) {
        listOf(homeTeam to homeColor, awayTeam to awayColor).forEachIndexed { index, (name, accent) ->
            Tab(
                selected = selectedTab == index,
                onClick = { onSelectTab(index) },
                text = {
                    Text(
                        text = name,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        fontWeight = FontWeight.Bold,
                        color = if (selectedTab == index) accent else MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                },
            )
        }
    }
}

private fun findStarterRating(player: StarterPlayer, ratings: List<PlayerRatingDto>): Double? {
    val last = player.name.substringAfterLast(' ')
    return ratings.firstOrNull { dto ->
        dto.name.equals(player.name, ignoreCase = true) ||
            (player.jersey.isNotBlank() && dto.jersey == player.jersey) ||
            (last.length > 2 && dto.name.contains(last, ignoreCase = true))
    }?.rating
}

@Composable
private fun PlayerRowItem(player: StarterPlayer, rating: Double?) {
    Surface(
        color = MaterialTheme.colorScheme.surfaceContainerHigh.copy(alpha = 0.5f),
        shape = RoundedCornerShape(8.dp),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.weight(1f),
            ) {
                if (player.jersey.isNotBlank()) {
                    Box(
                        modifier = Modifier.size(24.dp).clip(CircleShape).background(MaterialTheme.colorScheme.primaryContainer),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text(text = player.jersey, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onPrimaryContainer)
                    }
                }
                Text(text = player.name, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onSurface, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                if (rating != null && rating > 0.0) {
                    PitchRatingPill(rating = rating)
                }
                if (player.position.isNotBlank()) {
                    Surface(color = MaterialTheme.colorScheme.surfaceVariant, shape = RoundedCornerShape(4.dp)) {
                        Text(
                            text = player.position.uppercase(),
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                        )
                    }
                }
            }
        }
    }
}
