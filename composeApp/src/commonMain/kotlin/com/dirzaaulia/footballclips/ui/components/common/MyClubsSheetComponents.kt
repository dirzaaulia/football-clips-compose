package com.dirzaaulia.footballclips.ui.components.common

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.dirzaaulia.footballclips.data.model.remote.BigLeague
import com.dirzaaulia.footballclips.data.model.remote.SupportedClub

internal fun buildClubLeagueOptions(
    clubs: List<SupportedClub>,
    competitions: List<BigLeague>,
): List<BigLeague> = clubs.mapNotNull { club ->
    val code = club.leagueCode.takeIf { it.isNotBlank() } ?: return@mapNotNull null
    val name = club.leagueName.takeIf { it.isNotBlank() } ?: code
    code to name
}.distinctBy { it.first }.map { (code, name) ->
    competitions.firstOrNull {
        it.competitionId.equals(code, ignoreCase = true) ||
            it.id.equals(code, ignoreCase = true) ||
            it.name.equals(name, ignoreCase = true)
    } ?: BigLeague(id = code, name = name)
}

internal fun filterSupportedClubs(
    clubs: List<SupportedClub>,
    searchQuery: String,
    selectedLeagueCode: String?,
): List<SupportedClub> = clubs.filter { club ->
    val matchesLeague = selectedLeagueCode.isNullOrBlank() ||
        club.leagueCode.equals(selectedLeagueCode, ignoreCase = true)
    val matchesSearch = searchQuery.isBlank() ||
        club.name.contains(searchQuery, ignoreCase = true) ||
        (club.shortName?.contains(searchQuery, ignoreCase = true) == true) ||
        club.aliases.any { it.contains(searchQuery, ignoreCase = true) }
    matchesLeague && matchesSearch
}

@Composable
internal fun MyClubsSheetHeader(
    selectedCount: Int,
    isPremium: Boolean,
    freeLimit: Int,
    onDismissRequest: () -> Unit,
) {
    val slotSummary = when {
        isPremium -> "$selectedCount favorite clubs (Pro Unlimited)"
        selectedCount > freeLimit -> "$selectedCount favorite clubs (Grandfathered)"
        else -> "$selectedCount / $freeLimit Free Club Slots"
    }
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column {
            Text("My Clubs", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Black)
            Text(slotSummary, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.primary)
        }
        IconButton(onClick = onDismissRequest) {
            Icon(Icons.Default.Close, contentDescription = "Close")
        }
    }
}

@Composable
internal fun MyClubsSearchField(
    searchQuery: String,
    onQueryChange: (String) -> Unit,
) {
    OutlinedTextField(
        value = searchQuery,
        onValueChange = onQueryChange,
        modifier = Modifier.fillMaxWidth(),
        placeholder = { Text("Search your club...", style = MaterialTheme.typography.bodyMedium) },
        leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
        singleLine = true,
        shape = RoundedCornerShape(12.dp),
        colors = OutlinedTextFieldDefaults.colors(
            focusedBorderColor = MaterialTheme.colorScheme.primary,
            unfocusedBorderColor = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f),
        ),
    )
}
