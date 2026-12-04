package com.dirzaaulia.footballclips.ui.components.common

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.lazy.staggeredgrid.LazyVerticalStaggeredGrid
import androidx.compose.foundation.lazy.staggeredgrid.StaggeredGridCells
import androidx.compose.foundation.lazy.staggeredgrid.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.dirzaaulia.footballclips.data.model.remote.BigLeague
import com.dirzaaulia.footballclips.data.model.remote.SupportedClub
import com.dirzaaulia.footballclips.ui.adaptive.LocalIsBigScreen
import com.dirzaaulia.footballclips.ui.components.filter.LeagueDropdownSelector

const val FREE_CLUB_FOLLOW_LIMIT = 3

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MyClubsBottomSheet(
    selectedClubIds: Set<String>,
    onToggleClub: (String) -> Unit,
    onDismissRequest: () -> Unit,
    clubs: List<SupportedClub> = emptyList(),
    competitions: List<BigLeague> = emptyList(),
    isPremium: Boolean = false,
) {
    BoxWithConstraints {
        val isLandscape = maxHeight < 480.dp && maxWidth >= 480.dp
        val isBigScreen = LocalIsBigScreen.current || isLandscape
        val sheetWidth = if (isLandscape) maxWidth else 480.dp

        val sheetContent = @Composable { isSide: Boolean ->
            MyClubsSheetContent(
                selectedClubIds = selectedClubIds,
                onToggleClub = onToggleClub,
                onDismissRequest = onDismissRequest,
                clubs = clubs,
                competitions = competitions,
                isSideSheet = isSide,
                isPremium = isPremium,
            )
        }

        if (isBigScreen) {
            ModalSideSheet(
                onDismissRequest = onDismissRequest,
                sheetWidth = sheetWidth,
            ) { sheetContent(true) }
        } else {
            ModalBottomSheet(
                onDismissRequest = onDismissRequest,
                sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
                containerColor = MaterialTheme.colorScheme.surface,
                shape = RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp),
            ) { sheetContent(false) }
        }
    }
}

@Composable
internal fun MyClubsSheetContent(
    selectedClubIds: Set<String>,
    onToggleClub: (String) -> Unit,
    onDismissRequest: () -> Unit,
    clubs: List<SupportedClub>,
    competitions: List<BigLeague>,
    isSideSheet: Boolean,
    isPremium: Boolean,
) {
    var searchQuery by remember { mutableStateOf("") }
    var selectedLeagueCode by remember { mutableStateOf<String?>(null) }

    val clubLeagueOptions = remember(clubs, competitions) {
        clubs.mapNotNull { club ->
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
    }

    val filteredClubs = remember(clubs, searchQuery, selectedLeagueCode) {
        clubs.filter { club ->
            val matchesLeague = selectedLeagueCode.isNullOrBlank() ||
                club.leagueCode.equals(selectedLeagueCode, ignoreCase = true)
            val matchesSearch = searchQuery.isBlank() ||
                club.name.contains(searchQuery, ignoreCase = true) ||
                (club.shortName?.contains(searchQuery, ignoreCase = true) == true) ||
                club.aliases.any { it.contains(searchQuery, ignoreCase = true) }
            matchesLeague && matchesSearch
        }
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .then(if (isSideSheet) Modifier.fillMaxHeight() else Modifier)
            .then(if (!isSideSheet) Modifier.windowInsetsPadding(WindowInsets.navigationBars) else Modifier)
            .padding(horizontal = 20.dp)
            .padding(top = if (isSideSheet) 16.dp else 4.dp, bottom = 24.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column {
                Text(
                    text = "My Clubs",
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.Black,
                )
                val slotSummary = when {
                    isPremium -> "${selectedClubIds.size} favorite clubs (Pro Unlimited)"
                    selectedClubIds.size > FREE_CLUB_FOLLOW_LIMIT -> "${selectedClubIds.size} favorite clubs (Grandfathered)"
                    else -> "${selectedClubIds.size} / $FREE_CLUB_FOLLOW_LIMIT Free Club Slots"
                }
                Text(text = slotSummary, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.primary)
            }
            IconButton(onClick = onDismissRequest) {
                Icon(Icons.Default.Close, contentDescription = "Close")
            }
        }

        Spacer(modifier = Modifier.height(12.dp))

        OutlinedTextField(
            value = searchQuery,
            onValueChange = { searchQuery = it },
            modifier = Modifier.fillMaxWidth(),
            placeholder = { Text("Search your club...", style = MaterialTheme.typography.bodyMedium) },
            leadingIcon = { Icon(Icons.Default.Search, contentDescription = null, modifier = Modifier.size(20.dp)) },
            singleLine = true,
            shape = RoundedCornerShape(12.dp),
            colors = OutlinedTextFieldDefaults.colors(
                focusedBorderColor = MaterialTheme.colorScheme.primary,
                unfocusedBorderColor = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f),
            ),
        )

        Spacer(modifier = Modifier.height(12.dp))

        LeagueDropdownSelector(
            selectedCompetitionId = selectedLeagueCode,
            dynamicCompetitions = clubLeagueOptions,
            onLeagueSelected = { _, compId ->
                selectedLeagueCode = compId?.takeIf { it.isNotBlank() }
            },
            modifier = Modifier.fillMaxWidth(),
        )

        Spacer(modifier = Modifier.height(12.dp))

        val clubMinSize = if (LocalDensity.current.fontScale >= 1.5f) 260.dp else 150.dp

        LazyVerticalStaggeredGrid(
            columns = StaggeredGridCells.Adaptive(minSize = clubMinSize),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalItemSpacing = 8.dp,
            modifier = Modifier
                .fillMaxWidth()
                .then(if (isSideSheet) Modifier.weight(1f) else Modifier.heightIn(max = 420.dp)),
        ) {
            items(filteredClubs, key = { it.id }) { club ->
                ClubSelectionCard(
                    club = club,
                    isSelected = selectedClubIds.contains(club.id),
                    onToggle = { onToggleClub(club.id) },
                )
            }
        }

        if (selectedClubIds.isNotEmpty()) {
            Spacer(modifier = Modifier.height(12.dp))
            NotificationTopicsInlineSection()
        }
    }
}
