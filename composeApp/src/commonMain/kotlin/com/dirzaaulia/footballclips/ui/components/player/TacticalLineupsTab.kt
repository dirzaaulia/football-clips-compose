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
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.data.model.remote.MatchTacticsDto
import com.dirzaaulia.footballclips.data.model.remote.PlayerRatingDto
import com.dirzaaulia.footballclips.domain.model.Match
import com.dirzaaulia.footballclips.domain.model.StarterPlayer
import com.dirzaaulia.footballclips.ui.score.companion.PitchRatingPill
import com.dirzaaulia.footballclips.util.contrastingOnColor
import com.dirzaaulia.footballclips.util.resolveDistinctTeamColors
import com.dirzaaulia.footballclips.util.toLegibleColor

@Composable
internal fun TacticalLineupsTab(
    match: Match,
    tactics: MatchTacticsDto? = null,
) {
    val homeForm = match.formations?.home
    val awayForm = match.formations?.away
    val (homeColor, awayColor) = resolveDistinctTeamColors(
        (homeForm?.color ?: match.homeColor)?.toLegibleColor(Color(0xFF7098F8)),
        (awayForm?.color ?: match.awayColor)?.toLegibleColor(Color(0xFF4FC3F7)),
    )
    var selectedTeamTab by rememberSaveable(match.id) { mutableStateOf(0) }

    Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        FormationSummaryHeader(match.homeTeamName, homeForm?.formation, match.awayTeamName, awayForm?.formation, homeColor, awayColor)
        LineupsTeamTabRow(match.homeTeamName, match.awayTeamName, homeColor, awayColor, selectedTeamTab) { selectedTeamTab = it }
        val isHome = selectedTeamTab == 0
        val rawStarters = if (isHome) homeForm?.starters.orEmpty() else awayForm?.starters.orEmpty()
        val activeStarters = remember(rawStarters) { sortStartersForPitch(rawStarters) }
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
            val ratings = tactics?.playerRatings?.filter { it.side.equals(sideKey, ignoreCase = true) }.orEmpty()
            TacticalPitchView(
                formation = if (isHome) homeForm?.formation else awayForm?.formation,
                starters = activeStarters,
                isHome = isHome,
                teamColor = activeColor,
            )
            if (ratings.any { it.isEstimated }) {
                Text("Ratings marked (Est.) are calculated from match events.", style = MaterialTheme.typography.labelSmall, fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                activeStarters.forEach { player ->
                    PlayerRowItem(player = player, rating = findStarterRating(player, ratings), teamColor = activeColor)
                }
            }
        }
    }
}

internal fun sortStartersForPitch(starters: List<StarterPlayer>): List<StarterPlayer> {
    if (starters.any { (it.formationPlace ?: 0) > 0 }) {
        return starters.sortedWith(compareBy({ it.formationPlace?.takeIf { p -> p > 0 } ?: 99 }, { positionRank(it.position) }))
    }
    return starters.sortedBy { positionRank(it.position) }
}

private fun positionRank(pos: String): Int = when (pos.uppercase().trim()) {
    "GK", "G" -> 0
    "LB", "LWB", "CB", "LCB", "RCB", "RB", "RWB", "DF", "D" -> 1
    "CDM", "DM", "CM", "LCM", "RCM", "LM", "RM", "CAM", "AM", "MF", "M" -> 2
    "LW", "RW", "LF", "RF", "CF", "ST", "FW", "F" -> 3
    else -> 4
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
    Surface(color = MaterialTheme.colorScheme.surfaceContainerHigh, shape = RoundedCornerShape(8.dp), modifier = Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(text = "$homeTeam: ${homeFormation ?: "N/A"}", style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, color = homeColor, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
            Text(text = "vs", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(horizontal = 6.dp))
            Text(text = "$awayTeam: ${awayFormation ?: "N/A"}", style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, color = awayColor, maxLines = 1, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.End, modifier = Modifier.weight(1f))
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

private fun findStarterRating(player: StarterPlayer, ratings: List<PlayerRatingDto>): PlayerRatingDto? {
    ratings.firstOrNull { dto -> dto.name.equals(player.name, ignoreCase = true) }?.let { return it }
    if (player.jersey.isNotBlank()) {
        val byJersey = ratings.filter { it.jersey == player.jersey }
        if (byJersey.size == 1) return byJersey.first()
    }
    return null
}

@Composable
private fun PlayerRowItem(player: StarterPlayer, rating: PlayerRatingDto?, teamColor: Color) {
    val isGk = player.position.equals("GK", ignoreCase = true) || player.position.equals("G", ignoreCase = true)
    val badgeBg = if (isGk) Color(0xFFF59E0B) else teamColor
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
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.weight(1f)) {
                if (player.jersey.isNotBlank()) {
                    Box(modifier = Modifier.size(24.dp).clip(CircleShape).background(badgeBg), contentAlignment = Alignment.Center) {
                        Text(text = player.jersey, style = MaterialTheme.typography.labelSmall, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = contrastingOnColor(badgeBg))
                    }
                }
                Text(text = player.name, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onSurface, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                if (rating != null && rating.rating > 0.0) {
                    PitchRatingPill(rating = rating.rating)
                }
                if (player.position.isNotBlank()) {
                    Surface(color = MaterialTheme.colorScheme.surfaceVariant, shape = RoundedCornerShape(4.dp)) {
                        Text(
                            text = player.position.uppercase(),
                            style = MaterialTheme.typography.labelSmall,
                            fontSize = 11.sp,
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

