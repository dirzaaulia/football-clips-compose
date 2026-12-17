package com.dirzaaulia.footballclips.ui.score.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

@Composable
fun StandingsTableHeader(
    modifier: Modifier = Modifier,
    activeSort: String = "POS",
    isAsc: Boolean = true,
    showDetailedStats: Boolean = true,
    isLargeFont: Boolean = false,
    onSortClick: (String) -> Unit = {},
) {
    val posWidth = if (isLargeFont) 52.dp else 36.dp
    val pWidth = if (isLargeFont) 34.dp else 28.dp
    val gdWidth = if (isLargeFont) 44.dp else 32.dp
    val ptsWidth = if (isLargeFont) 54.dp else 42.dp

    Surface(
        color = MaterialTheme.colorScheme.surfaceVariant,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
        shape = RoundedCornerShape(12.dp),
        modifier = modifier.fillMaxWidth(),
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            StandingsHeaderCell(
                text = if (activeSort == "POS") (if (isAsc) "# \u25B2" else "# \u25BC") else "#",
                width = posWidth,
                textAlign = TextAlign.Start,
                onClick = { onSortClick("POS") },
            )
            if (isLargeFont) {
                Spacer(modifier = Modifier.width(4.dp))
            }
            Text(
                text = "Club",
                style = MaterialTheme.typography.labelMedium,
                fontWeight = FontWeight.Bold,
                maxLines = 1,
                softWrap = false,
                modifier = Modifier.weight(1f),
            )
            Spacer(modifier = Modifier.width(6.dp))
            StandingsHeaderCell(text = "P", width = pWidth)
            if (showDetailedStats) {
                StandingsHeaderCell(
                    text = if (activeSort == "W") (if (isAsc) "W \u25B2" else "W \u25BC") else "W",
                    width = 28.dp,
                    onClick = { onSortClick("W") },
                )
                StandingsHeaderCell(text = "D", width = 28.dp)
                StandingsHeaderCell(
                    text = if (activeSort == "L") (if (isAsc) "L \u25B2" else "L \u25BC") else "L",
                    width = 28.dp,
                    onClick = { onSortClick("L") },
                )
            }
            StandingsHeaderCell(
                text = if (activeSort == "GD") (if (isAsc) "GD \u25B2" else "GD \u25BC") else "GD",
                width = gdWidth,
                onClick = { onSortClick("GD") },
            )
            StandingsHeaderCell(
                text = if (activeSort == "PTS") (if (isAsc) "PTS \u25B2" else "PTS \u25BC") else "PTS",
                width = ptsWidth,
                fontWeight = FontWeight.Black,
                onClick = { onSortClick("PTS") },
            )
        }
    }
}

@Composable
private fun StandingsHeaderCell(
    text: String,
    width: Dp,
    fontWeight: FontWeight = FontWeight.Bold,
    textAlign: TextAlign = TextAlign.Center,
    onClick: (() -> Unit)? = null,
) {
    Text(
        text = text,
        style = MaterialTheme.typography.labelMedium,
        fontWeight = fontWeight,
        textAlign = textAlign,
        maxLines = 1,
        softWrap = false,
        modifier = Modifier
            .width(width)
            .then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier),
    )
}
