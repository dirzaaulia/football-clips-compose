package com.dirzaaulia.footballclips.ui.score.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

@Composable
internal fun FixturesFilterSheetHeader(
    onReset: () -> Unit,
    onDismiss: () -> Unit,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = "Filter Fixtures",
            style = MaterialTheme.typography.titleLarge,
            fontWeight = FontWeight.Black,
        )
        Row(verticalAlignment = Alignment.CenterVertically) {
            TextButton(onClick = onReset) {
                Text("Reset", fontWeight = FontWeight.Bold)
            }
            IconButton(onClick = onDismiss) {
                Icon(Icons.Default.Close, contentDescription = "Close Filters")
            }
        }
    }
}

@Composable
internal fun FixturesFilterSectionLabel(text: String) {
    Text(
        text = text,
        style = MaterialTheme.typography.labelLarge,
        fontWeight = FontWeight.Bold,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
    )
}

@Composable
internal fun FixturesMyClubsFilterRow(
    isMyClubsActive: Boolean,
    favoriteClubsCount: Int,
    onToggleMyClubs: () -> Unit,
    onOpenMyClubsSheet: () -> Unit,
) {
    val activeGold = Color(0xFFFFB300)
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Surface(
            onClick = { if (favoriteClubsCount == 0) onOpenMyClubsSheet() else onToggleMyClubs() },
            shape = RoundedCornerShape(14.dp),
            color = if (isMyClubsActive) activeGold.copy(alpha = 0.16f) else MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.45f),
            border = BorderStroke(1.dp, if (isMyClubsActive) activeGold else MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f)),
            modifier = Modifier.weight(1f),
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Icon(Icons.Default.Star, contentDescription = null, tint = if (isMyClubsActive || favoriteClubsCount > 0) activeGold else MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(18.dp))
                Text(if (favoriteClubsCount > 0) "My Clubs Only ($favoriteClubsCount)" else "Follow My Clubs", style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Bold)
            }
        }
        if (favoriteClubsCount > 0) {
            TextButton(onClick = onOpenMyClubsSheet) { Text("Edit", fontWeight = FontWeight.Bold) }
        }
    }
}
