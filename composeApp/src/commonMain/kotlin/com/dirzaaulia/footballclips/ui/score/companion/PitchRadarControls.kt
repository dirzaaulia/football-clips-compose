package com.dirzaaulia.footballclips.ui.score.companion

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.data.model.remote.MatchTacticsDto
import com.dirzaaulia.footballclips.data.model.remote.PassNodeDto
import com.dirzaaulia.footballclips.data.model.remote.ShotEventDto
import com.dirzaaulia.footballclips.domain.model.PitchPlay

@Composable
internal fun PitchModeSelector(
    selectedMode: PitchViewMode,
    availableModes: List<PitchViewMode> = PitchViewMode.entries,
    onSelectMode: (PitchViewMode) -> Unit,
) {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(5.dp)) {
        availableModes.forEach { mode ->
            val label = when (mode) {
                PitchViewMode.SHOTS -> "Shots"
                PitchViewMode.HEATMAP -> "Heat"
                PitchViewMode.PASSES -> "Passes"
                PitchViewMode.CONTROL -> "Control"
                PitchViewMode.REPLAY -> "Replay"
            }
            val isSelected = mode == selectedMode
            Surface(
                shape = RoundedCornerShape(8.dp),
                color = if (isSelected) Color(0xFFDFFF00) else Color(0xFF1E293B),
                modifier = Modifier.weight(1f).minimumInteractiveComponentSize().clickable { onSelectMode(mode) },
            ) {
                Text(
                    text = label,
                    color = if (isSelected) Color(0xFF0A0A0C) else Color.White,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.padding(vertical = 8.dp),
                )
            }
        }
    }
}

@Composable
internal fun PitchSubControlsRow(
    selectedMode: PitchViewMode,
    selectedCategory: String,
    onSelectCategory: (String) -> Unit,
    shotFilter: String,
    onSelectShotFilter: (String) -> Unit,
    passSide: String,
    onSelectPassSide: (String) -> Unit,
    homeTeam: String,
    awayTeam: String,
) {
    when (selectedMode) {
        PitchViewMode.SHOTS -> ShotOutcomeFilters(selectedFilter = shotFilter, onSelect = onSelectShotFilter)
        PitchViewMode.REPLAY -> PitchCategoryFilters(selectedCategory = selectedCategory, onSelect = onSelectCategory)
        PitchViewMode.PASSES -> Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            listOf("home" to compactClubChipLabel(homeTeam, awayTeam, isHome = true), "away" to compactClubChipLabel(homeTeam, awayTeam, isHome = false)).forEach { (key, label) ->
                val selected = passSide == key
                Surface(
                    shape = RoundedCornerShape(6.dp),
                    color = if (selected) Color(0xFFDFFF00) else Color(0xFF1E293B),
                    modifier = Modifier.minimumInteractiveComponentSize().clickable { onSelectPassSide(key) },
                ) {
                    Text(
                        text = label,
                        color = if (selected) Color(0xFF0A0A0C) else Color.White,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                    )
                }
            }
        }
        else -> Unit
    }
}

@Composable
internal fun PitchFooterSection(
    selectedMode: PitchViewMode,
    selectedPlay: PitchPlay?,
    selectedShot: ShotEventDto?,
    selectedPassNode: PassNodeDto?,
    passSide: String,
    tactics: MatchTacticsDto?,
    hColor: Color,
    aColor: Color,
    isProLabUnlocked: Boolean,
    onUpgradeToPro: (() -> Unit)? = null,
) {
    if (selectedMode == PitchViewMode.SHOTS && selectedShot != null) {
        PitchGoalmouthHudCard(shot = selectedShot, homeColor = hColor, awayColor = aColor)
    } else if (selectedMode == PitchViewMode.PASSES && selectedPassNode != null && isProLabUnlocked) {
        val links = if (passSide == "away") tactics?.passNetwork?.away?.links.orEmpty() else tactics?.passNetwork?.home?.links.orEmpty()
        val rating = tactics?.playerRatings?.firstOrNull { it.name.equals(selectedPassNode.name, ignoreCase = true) }
        PitchPassNodeDetailCard(node = selectedPassNode, links = links, rating = rating)
    } else {
        selectedPlay?.let { p ->
            PitchActionBanner(playText = p.text.ifBlank { "${p.teamName.orEmpty()} ${p.typeText}" }, clock = p.clock)
        }
    }
    tactics?.let {
        PitchTacticalMetricsRow(tactics = it, homeColor = hColor, awayColor = aColor)
        PitchTopRatingsStrip(ratings = it.playerRatings, homeColor = hColor, awayColor = aColor)
        if (isProLabUnlocked) {
            PitchXgRaceChart(tactics = it, homeColor = hColor, awayColor = aColor)
            PitchProLabDepthStrip(tactics = it, passSide = passSide)
            PitchBriefCard(brief = it.aiTacticalBrief)
        } else {
            PitchProLabLockedNotice(onClick = onUpgradeToPro)
        }
    }
}

internal fun filterShotsByOutcome(shots: List<ShotEventDto>, maxMinute: Int, filter: String): List<ShotEventDto> {
    val timed = shots.filter { it.minute <= maxMinute }
    return when (filter) {
        "GOALS" -> timed.filter { it.isGoal }
        "ON_TARGET" -> timed.filter { it.isOnTarget || it.isGoal }
        "OFF" -> timed.filter { !it.isOnTarget && !it.isGoal }
        else -> timed
    }
}

internal fun filterPlaysByCategory(plays: List<PitchPlay>, cat: String, maxMinute: Int): List<PitchPlay> {
    val byMinute = plays.filter { (it.clock.filter(Char::isDigit).toIntOrNull() ?: 0) <= maxMinute }
    if (cat == "ALL") return byMinute
    return byMinute.filter { p ->
        when (cat) {
            "GOALS" -> p.isGoal
            "SHOTS" -> p.isShot
            "CARDS" -> p.isCard
            "CORNERS" -> p.isCorner
            "SUBS" -> p.isSub
            else -> true
        }
    }
}

@Composable
private fun PitchCategoryFilters(selectedCategory: String, onSelect: (String) -> Unit) {
    val categories = listOf("ALL", "GOALS", "SHOTS", "CARDS", "CORNERS", "SUBS")
    LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp), contentPadding = PaddingValues(bottom = 2.dp)) {
        items(categories, key = { it }) { cat ->
            val isSelected = cat == selectedCategory
            Surface(
                shape = RoundedCornerShape(6.dp),
                color = if (isSelected) Color(0xFFDFFF00) else Color(0xFF1E293B),
                modifier = Modifier.minimumInteractiveComponentSize().clickable { onSelect(cat) },
            ) {
                Text(
                    text = cat,
                    color = if (isSelected) Color(0xFF0A0A0C) else Color.White,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                )
            }
        }
    }
}
