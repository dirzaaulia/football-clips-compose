package com.dirzaaulia.footballclips.ui.components.player

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.data.model.remote.OfficialInfoDto
import com.dirzaaulia.footballclips.data.model.remote.VenueInfoDto

@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun MatchVenueOfficialsCard(
    venue: VenueInfoDto?,
    officials: List<OfficialInfoDto>,
) {
    val hasVenue = venue != null && (venue.name.isNotBlank() || venue.attendance > 0 || venue.capacity > 0)
    if (!hasVenue && officials.isEmpty()) return
    Surface(
        shape = RoundedCornerShape(12.dp),
        color = MaterialTheme.colorScheme.surfaceContainerHigh,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.3f)),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(
                text = "MATCH INFO",
                style = MaterialTheme.typography.labelSmall,
                fontWeight = FontWeight.Black,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                letterSpacing = 0.7.sp,
            )
            if (venue != null && venue.name.isNotBlank()) {
                val place = listOf(venue.name, venue.city, venue.country).filter { it.isNotBlank() }.joinToString(", ")
                Text(text = place, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
            }
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                if (venue != null && venue.attendance > 0) InfoChip("Attendance: ${formatGroupingInt(venue.attendance)}")
                if (venue != null && venue.capacity > 0) InfoChip("Capacity: ${formatGroupingInt(venue.capacity)}")
                if (venue != null && venue.yearBuilt > 0) InfoChip("Opened: ${venue.yearBuilt}")
                officials.take(3).forEach { off ->
                    val rolePrefix = off.role.takeIf { it.isNotBlank() }?.let { "$it: " }.orEmpty()
                    InfoChip("$rolePrefix${off.name}")
                }
            }
        }
    }
}

@Composable
private fun InfoChip(text: String) {
    Surface(
        shape = RoundedCornerShape(6.dp),
        color = MaterialTheme.colorScheme.surfaceContainer,
    ) {
        Text(
            text = text,
            style = MaterialTheme.typography.labelSmall,
            fontSize = 11.sp,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
        )
    }
}

private fun formatGroupingInt(value: Int): String {
    val raw = value.toString()
    val sb = StringBuilder()
    for (i in raw.indices) {
        sb.append(raw[i])
        val rem = raw.length - 1 - i
        if (rem > 0 && rem % 3 == 0) sb.append(',')
    }
    return sb.toString()
}
