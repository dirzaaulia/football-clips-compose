package com.dirzaaulia.footballclips.ui.components.player

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.data.model.remote.MatchTacticsDto
import com.dirzaaulia.footballclips.domain.model.Match
import com.dirzaaulia.footballclips.ui.score.companion.formatOneDecimal
import com.dirzaaulia.footballclips.util.toLegibleColor

private data class StatSectionGroup(
    val title: String,
    val metrics: List<Pair<String, String>>,
)

@Composable
internal fun TacticalStatisticsTab(
    match: Match,
    tactics: MatchTacticsDto? = null,
    selectedMinute: Int? = null,
    onMinuteSelected: ((Int) -> Unit)? = null,
) {
    val stats = match.statistics ?: return
    val homeStats = stats["home"] ?: emptyMap()
    val awayStats = stats["away"] ?: emptyMap()
    val homeColor = match.homeColor.toLegibleColor(Color(0xFF7098F8))
    val awayColor = match.awayColor.toLegibleColor(Color(0xFF4FC3F7))

    Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        tactics?.let {
            StatisticsHeroOverview(
                tactics = it,
                homeStats = homeStats,
                awayStats = awayStats,
                homeTeam = match.homeTeamName,
                awayTeam = match.awayTeamName,
                homeColor = homeColor,
                awayColor = awayColor,
            )
        }
        MatchMomentumCanvas(
            homeTeam = match.homeTeamName,
            awayTeam = match.awayTeamName,
            homeColor = homeColor,
            awayColor = awayColor,
            momentumBins = tactics?.momentumBins.orEmpty(),
            selectedMinute = selectedMinute,
            onMinuteSelected = onMinuteSelected,
        )
        GroupedStatisticsSections(
            homeStats = homeStats,
            awayStats = awayStats,
            homeColor = homeColor,
            awayColor = awayColor,
        )
    }
}

@Composable
private fun StatisticsHeroOverview(
    tactics: MatchTacticsDto,
    homeStats: Map<String, String>,
    awayStats: Map<String, String>,
    homeTeam: String,
    awayTeam: String,
    homeColor: Color,
    awayColor: Color,
) {
    Surface(
        shape = RoundedCornerShape(12.dp),
        color = MaterialTheme.colorScheme.surfaceContainerHigh,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.3f)),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(homeTeam, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = homeColor, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
                Text(awayTeam, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = awayColor, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            StatisticsHeroChipsRow(tactics, homeStats, awayStats, homeColor, awayColor)
        }
    }
}

@Composable
private fun StatisticsHeroChipsRow(
    tactics: MatchTacticsDto,
    homeStats: Map<String, String>,
    awayStats: Map<String, String>,
    homeColor: Color,
    awayColor: Color,
) {
    val xgLabel = if (tactics.xgSummary.isEstimated) "EST. xG" else "SHOT QUALITY (xG)"
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        HeroStatChip(xgLabel, formatOneDecimal(tactics.xgSummary.home), formatOneDecimal(tactics.xgSummary.away), homeColor, awayColor, Modifier.weight(1f))
        HeroStatChip("POSSESSION", homeStats["possessionPct"] ?: "-", awayStats["possessionPct"] ?: "-", homeColor, awayColor, Modifier.weight(1f))
        HeroStatChip("ON TARGET", homeStats["shotsOnTarget"] ?: "${tactics.xgSummary.homeOnTarget}", awayStats["shotsOnTarget"] ?: "${tactics.xgSummary.awayOnTarget}", homeColor, awayColor, Modifier.weight(1f))
    }
}

@Composable
private fun HeroStatChip(
    label: String,
    homeValue: String,
    awayValue: String,
    homeColor: Color,
    awayColor: Color,
    modifier: Modifier = Modifier,
) {
    Surface(
        shape = RoundedCornerShape(8.dp),
        color = MaterialTheme.colorScheme.surfaceContainer,
        modifier = modifier,
    ) {
        Column(modifier = Modifier.padding(horizontal = 8.dp, vertical = 6.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Text(text = label, style = MaterialTheme.typography.labelSmall, fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1)
            Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(text = homeValue, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.ExtraBold, color = homeColor, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(text = "-", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Text(text = awayValue, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.ExtraBold, color = awayColor, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
        }
    }
}

@Composable
private fun GroupedStatisticsSections(
    homeStats: Map<String, String>,
    awayStats: Map<String, String>,
    homeColor: Color,
    awayColor: Color,
) {
    val groups = listOf(
        StatSectionGroup("ATTACKING", listOf("totalShots" to "Total Shots", "shotsOnTarget" to "Shots on Target", "wonCorners" to "Corner Kicks", "offsides" to "Offsides")),
        StatSectionGroup("POSSESSION & PASSING", listOf("possessionPct" to "Possession %", "passPct" to "Pass Accuracy %", "totalPasses" to "Total Passes")),
        StatSectionGroup("DISCIPLINE & KEEPING", listOf("saves" to "Goalkeeper Saves", "foulsCommitted" to "Fouls", "yellowCards" to "Yellow Cards", "redCards" to "Red Cards")),
    )
    groups.forEach { group ->
        val rows = group.metrics.filter { (k, _) -> homeStats.containsKey(k) || awayStats.containsKey(k) }
        if (rows.isNotEmpty()) {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(text = group.title, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Black, color = MaterialTheme.colorScheme.onSurfaceVariant, letterSpacing = 0.7.sp)
                rows.forEach { (key, label) ->
                    StatDuelRow(
                        label = label,
                        homeValue = homeStats[key] ?: "-",
                        awayValue = awayStats[key] ?: "-",
                        homeColor = homeColor,
                        awayColor = awayColor,
                    )
                }
            }
        }
    }
}

@Composable
private fun StatDuelRow(
    label: String,
    homeValue: String,
    awayValue: String,
    homeColor: Color,
    awayColor: Color,
) {
    val homeNum = homeValue.filter { it.isDigit() || it == '.' }.toFloatOrNull() ?: 1f
    val awayNum = awayValue.filter { it.isDigit() || it == '.' }.toFloatOrNull() ?: 1f
    val total = (homeNum + awayNum).coerceAtLeast(1f)
    val homeRatio = (homeNum / total).coerceIn(0.1f, 0.9f)

    Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(3.dp)) {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Text(text = homeValue, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.ExtraBold, color = homeColor)
            Text(text = label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant, fontWeight = FontWeight.Medium)
            Text(text = awayValue, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.ExtraBold, color = awayColor)
        }
        Row(modifier = Modifier.fillMaxWidth().height(6.dp).clip(RoundedCornerShape(3.dp)).background(MaterialTheme.colorScheme.surfaceVariant)) {
            Box(modifier = Modifier.weight(homeRatio).fillMaxHeight().background(homeColor))
            Spacer(modifier = Modifier.width(2.dp))
            Box(modifier = Modifier.weight(1f - homeRatio).fillMaxHeight().background(awayColor))
        }
    }
}
