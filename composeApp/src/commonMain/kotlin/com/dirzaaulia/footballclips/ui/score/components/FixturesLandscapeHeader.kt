package com.dirzaaulia.footballclips.ui.score.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.outlined.StarBorder
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.ui.components.filter.SeasonDropdownSelector
import com.dirzaaulia.footballclips.ui.score.MatchStatusFilter

@Composable
internal fun FixturesLandscapeHeader(
    selectedSeason: Int,
    onSeasonSelected: (Int) -> Unit,
    selectedStatusFilter: MatchStatusFilter,
    onStatusFilterSelected: (MatchStatusFilter) -> Unit,
    isLiveOnlyActive: Boolean,
    onToggleLiveOnly: () -> Unit,
    liveMatchCount: Int,
    favoriteClubs: Set<String>,
    isMyClubsActive: Boolean,
    onToggleMyClubs: () -> Unit,
    onOpenMyClubsSheet: () -> Unit,
    onNavigateToSettings: () -> Unit = {},
    modifier: Modifier = Modifier,
) {
    Row(
        modifier = modifier.fillMaxWidth().padding(bottom = 8.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Text("Fixtures", style = MaterialTheme.typography.headlineLarge, fontWeight = FontWeight.Black, letterSpacing = (-0.5).sp)
            SeasonDropdownSelector(selectedSeason, onSeasonSelected, isCompact = true)
        }
        LandscapeHeaderFilterPills(
            selectedStatusFilter, onStatusFilterSelected, isLiveOnlyActive, onToggleLiveOnly,
            liveMatchCount, favoriteClubs, isMyClubsActive, onToggleMyClubs, onOpenMyClubsSheet, onNavigateToSettings,
        )
    }
}

@Composable
private fun LandscapeHeaderFilterPills(
    selectedStatusFilter: MatchStatusFilter,
    onStatusFilterSelected: (MatchStatusFilter) -> Unit,
    isLiveOnlyActive: Boolean,
    onToggleLiveOnly: () -> Unit,
    liveMatchCount: Int,
    favoriteClubs: Set<String>,
    isMyClubsActive: Boolean,
    onToggleMyClubs: () -> Unit,
    onOpenMyClubsSheet: () -> Unit,
    onNavigateToSettings: () -> Unit,
) {
    val selectStatus = { filter: MatchStatusFilter ->
        if (isLiveOnlyActive) onToggleLiveOnly()
        onStatusFilterSelected(filter)
    }
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        StatusPill("All", selectedStatusFilter == MatchStatusFilter.ALL && !isLiveOnlyActive) { selectStatus(MatchStatusFilter.ALL) }
        LandscapeLivePill(isLiveOnlyActive, liveMatchCount, onToggleLiveOnly)
        StatusPill("Finished", selectedStatusFilter == MatchStatusFilter.FINISHED && !isLiveOnlyActive) { selectStatus(MatchStatusFilter.FINISHED) }
        StatusPill("Upcoming", selectedStatusFilter == MatchStatusFilter.UPCOMING && !isLiveOnlyActive) { selectStatus(MatchStatusFilter.UPCOMING) }
        LandscapeMyClubsPill(favoriteClubs, isMyClubsActive) {
            if (favoriteClubs.isEmpty()) onOpenMyClubsSheet() else onToggleMyClubs()
        }
        IconButton(onClick = onNavigateToSettings, modifier = Modifier.size(30.dp)) {
            Icon(Icons.Default.Settings, contentDescription = "Settings", tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(18.dp))
        }
    }
}

@Composable
private fun LandscapeLivePill(isLiveOnlyActive: Boolean, liveMatchCount: Int, onClick: () -> Unit) {
    val liveRed = Color(0xFFEF4444)
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(20.dp),
        color = if (isLiveOnlyActive) liveRed else liveRed.copy(alpha = 0.15f),
        border = BorderStroke(1.dp, if (isLiveOnlyActive) liveRed else liveRed.copy(alpha = 0.4f)),
        modifier = Modifier.height(30.dp),
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(5.dp),
            modifier = Modifier.padding(horizontal = 10.dp),
        ) {
            Box(modifier = Modifier.size(6.dp).clip(CircleShape).background(if (isLiveOnlyActive) Color.White else liveRed))
            Text(
                text = if (liveMatchCount > 0) "Live $liveMatchCount" else "Live",
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                color = if (isLiveOnlyActive) Color.White else liveRed,
            )
        }
    }
}

@Composable
private fun LandscapeMyClubsPill(
    favoriteClubs: Set<String>,
    isMyClubsActive: Boolean,
    onClick: () -> Unit,
) {
    val gold = Color(0xFFFFB300)
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(20.dp),
        color = if (isMyClubsActive) gold.copy(alpha = 0.2f) else MaterialTheme.colorScheme.surfaceContainerHigh,
        border = BorderStroke(1.dp, if (isMyClubsActive) gold else Color.Transparent),
        modifier = Modifier.height(30.dp),
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp),
            modifier = Modifier.padding(horizontal = 10.dp),
        ) {
            Icon(
                imageVector = if (isMyClubsActive || favoriteClubs.isNotEmpty()) Icons.Default.Star else Icons.Outlined.StarBorder,
                contentDescription = "My Clubs",
                tint = if (isMyClubsActive || favoriteClubs.isNotEmpty()) gold else MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.size(14.dp),
            )
            Text(
                text = if (favoriteClubs.isNotEmpty()) "My Clubs (${favoriteClubs.size})" else "My Clubs",
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                color = if (isMyClubsActive) gold else MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}

@Composable
private fun StatusPill(
    text: String,
    isSelected: Boolean,
    onClick: () -> Unit,
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(20.dp),
        color = if (isSelected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.surfaceContainerHigh,
        modifier = Modifier.height(30.dp),
    ) {
        Box(modifier = Modifier.padding(horizontal = 12.dp), contentAlignment = Alignment.Center) {
            Text(
                text = text,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                color = if (isSelected) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}
