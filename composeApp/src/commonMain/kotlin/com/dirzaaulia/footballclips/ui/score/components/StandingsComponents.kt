package com.dirzaaulia.footballclips.ui.score.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ShoppingBag
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.ui.theme.VoltLime
import com.dirzaaulia.footballclips.ui.theme.VoltLimeDarkText

@Composable
fun OfficialJerseyCard(modifier: Modifier = Modifier) {
    Card(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp),
    ) {
        Row(
            modifier = Modifier.padding(16.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Surface(
                color = MaterialTheme.colorScheme.primary.copy(alpha = 0.15f),
                shape = CircleShape,
                modifier = Modifier.size(48.dp),
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        imageVector = Icons.Default.ShoppingBag,
                        contentDescription = "Official Jersey",
                        tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(24.dp),
                    )
                }
            }
            Spacer(modifier = Modifier.width(12.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "Official Club Jerseys 2026/27",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onSurface,
                )
                Text(
                    text = "Get authentic kits & official merchandise with exclusive discounts.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            Spacer(modifier = Modifier.width(8.dp))
            Button(
                onClick = { },
                shape = RoundedCornerShape(10.dp),
                colors = ButtonDefaults.buttonColors(containerColor = VoltLime, contentColor = VoltLimeDarkText),
                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
            ) {
                Text("Shop", fontWeight = FontWeight.Bold, fontSize = 12.sp)
            }
        }
    }
}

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

@Composable
fun FormBadges(form: String?, modifier: Modifier = Modifier) {
    if (form.isNullOrBlank()) return
    val outcomes = form.replace(",", " ")
        .split(" ")
        .filter { it.isNotBlank() }
        .flatMap { token -> if (token.length > 1 && token.all { it in "WDLwdl" }) token.map { it.toString() } else listOf(token) }
        .map { it.uppercase().trim() }
        .filter { it in listOf("W", "D", "L") }
        .takeLast(5)

    if (outcomes.isEmpty()) return

    Row(
        modifier = modifier,
        horizontalArrangement = Arrangement.spacedBy(3.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        outcomes.forEach { outcome ->
            val (bgColor, text) = when (outcome) {
                "W" -> Color(0xFF34C759) to "W"
                "D" -> Color(0xFF8E8E93) to "D"
                "L" -> Color(0xFFFF3B30) to "L"
                else -> Color.Transparent to outcome
            }
            Box(
                modifier = Modifier
                    .size(16.dp)
                    .clip(CircleShape)
                    .background(bgColor),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = text,
                    color = Color.White,
                    fontSize = 9.sp,
                    fontWeight = FontWeight.Black,
                    lineHeight = 9.sp
                )
            }
        }
    }
}


