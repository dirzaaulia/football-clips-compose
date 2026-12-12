package com.dirzaaulia.footballclips.ui.home

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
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
import com.dirzaaulia.footballclips.ui.theme.LocalThemeIsDark
import com.dirzaaulia.footballclips.ui.theme.VoltLime

internal fun buildActiveFilterSummary(
    leagueCount: Int,
    searchQuery: String,
): String {
    val trimmedQuery = searchQuery.trim()
    val leaguePart = if (leagueCount == 1) "1 league" else "$leagueCount leagues"
    return when {
        leagueCount > 0 && trimmedQuery.isNotEmpty() -> "Filtered ($leaguePart - Query : $trimmedQuery)"
        leagueCount > 0 -> "Filtered ($leaguePart)"
        trimmedQuery.isNotEmpty() -> "Filtered (Query : $trimmedQuery)"
        else -> "Filtered"
    }
}

@Composable
internal fun ActiveMultiLeagueFilterBar(
    selectedLeagues: Set<String>,
    searchQuery: String,
    onEditFilter: () -> Unit,
    onClearAll: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val isDark = LocalThemeIsDark.current
    val accentColor = if (isDark) VoltLime else MaterialTheme.colorScheme.primary
    val summary = buildActiveFilterSummary(selectedLeagues.size, searchQuery)
    Surface(
        shape = RoundedCornerShape(999.dp),
        color = MaterialTheme.colorScheme.surfaceContainerHigh,
        border = BorderStroke(1.dp, accentColor.copy(alpha = if (isDark) 0.40f else 0.35f)),
        modifier = modifier.fillMaxWidth().heightIn(min = 40.dp),
    ) {
        Row(
            modifier = Modifier.padding(start = 14.dp, end = 6.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            FilterSummaryContent(summary, accentColor, onEditFilter, Modifier.weight(1f))
            FilterIndicatorResetButton(accentColor, onClearAll)
        }
    }
}

@Composable
private fun FilterSummaryContent(
    summary: String,
    accentColor: Color,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(999.dp))
            .clickable(onClick = onClick)
            .padding(vertical = 8.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            modifier = Modifier
                .size(8.dp)
                .clip(CircleShape)
                .background(accentColor),
        )
        Text(
            text = summary,
            fontSize = 12.sp,
            fontWeight = FontWeight.SemiBold,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            color = MaterialTheme.colorScheme.onSurface,
        )
    }
}

@Composable
private fun FilterIndicatorResetButton(
    accentColor: Color,
    onClick: () -> Unit,
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(999.dp),
        color = Color.Transparent,
        modifier = Modifier.heightIn(min = 36.dp),
    ) {
        Box(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
            contentAlignment = Alignment.Center,
        ) {
            Text(
                text = "Reset",
                fontSize = 12.sp,
                fontWeight = FontWeight.Bold,
                color = accentColor,
            )
        }
    }
}
