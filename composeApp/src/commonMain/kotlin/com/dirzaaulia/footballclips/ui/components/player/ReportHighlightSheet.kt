package com.dirzaaulia.footballclips.ui.components.player

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.dirzaaulia.footballclips.data.analytics.AppAnalytics
import com.dirzaaulia.footballclips.data.model.NetworkResult
import com.dirzaaulia.footballclips.data.repository.HighlightReportDto
import com.dirzaaulia.footballclips.data.repository.OracleVmRepository
import com.dirzaaulia.footballclips.domain.model.Match
import com.dirzaaulia.footballclips.ui.theme.VoltLime
import com.dirzaaulia.footballclips.ui.theme.VoltLimeDarkText
import kotlinx.coroutines.launch
import org.koin.compose.koinInject

private val REPORT_REASONS = listOf(
    "wrong_match" to "Wrong match / teams",
    "unavailable_geoblocked" to "Unavailable / geo-blocked",
    "low_quality_unofficial" to "Unofficial / low quality",
    "other" to "Other issue",
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun ReportHighlightSheet(
    match: Match,
    videoId: String,
    onDismiss: () -> Unit,
    onSubmitted: (String) -> Unit,
) {
    val isPreview = LocalInspectionMode.current
    val repo: OracleVmRepository? = if (!isPreview) koinInject() else null
    val analytics: AppAnalytics? = if (!isPreview) koinInject() else null
    val scope = rememberCoroutineScope()

    var selectedReason by remember { mutableStateOf(REPORT_REASONS.first().first) }
    var note by remember { mutableStateOf("") }
    var isSubmitting by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = MaterialTheme.colorScheme.surface,
    ) {
        ReportHighlightFormContent(
            match = match,
            videoId = videoId,
            selectedReason = selectedReason,
            note = note,
            isSubmitting = isSubmitting,
            errorMsg = errorMsg,
            onReasonSelected = { selectedReason = it },
            onNoteChanged = { if (it.length <= 200) note = it },
            onSubmit = {
                if (isSubmitting || repo == null) return@ReportHighlightFormContent
                isSubmitting = true
                errorMsg = null
                scope.launch {
                    val dto = HighlightReportDto(
                        matchId = match.id,
                        homeTeamName = match.homeTeamName,
                        awayTeamName = match.awayTeamName,
                        competitionName = match.competitionName,
                        reportedVideoId = videoId,
                        reason = selectedReason,
                        note = note.trim().takeIf { it.isNotEmpty() },
                    )
                    when (repo.reportHighlightIssue(dto)) {
                        is NetworkResult.Success -> {
                            analytics?.trackHighlightReported(match.id, videoId, selectedReason)
                            onSubmitted("Report sent! Our team will review & update this highlight.")
                            onDismiss()
                        }
                        else -> {
                            isSubmitting = false
                            errorMsg = "Could not send report. Please try again."
                        }
                    }
                }
            },
        )
    }
}

@Composable
internal fun ReportHighlightFormContent(
    match: Match,
    videoId: String,
    selectedReason: String,
    note: String,
    isSubmitting: Boolean,
    errorMsg: String?,
    onReasonSelected: (String) -> Unit,
    onNoteChanged: (String) -> Unit,
    onSubmit: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(horizontal = 20.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(
            text = "Report Highlight Video",
            style = MaterialTheme.typography.titleLarge,
            fontWeight = FontWeight.ExtraBold,
            color = MaterialTheme.colorScheme.onSurface,
        )
        Text(
            text = "${match.homeTeamName} vs ${match.awayTeamName} • Video: $videoId",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        ReportReasonChips(selectedReason = selectedReason, onReasonSelected = onReasonSelected)
        OutlinedTextField(
            value = note,
            onValueChange = onNoteChanged,
            label = { Text("Optional note (max 200 chars)") },
            modifier = Modifier.fillMaxWidth(),
            maxLines = 3,
            shape = RoundedCornerShape(12.dp),
        )
        errorMsg?.let { msg ->
            Text(text = msg, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.error)
        }
        Button(
            onClick = onSubmit,
            enabled = !isSubmitting,
            modifier = Modifier.fillMaxWidth().height(48.dp),
            colors = ButtonDefaults.buttonColors(containerColor = VoltLime, contentColor = VoltLimeDarkText),
            border = BorderStroke(1.dp, VoltLime.copy(alpha = 0.5f)),
            shape = RoundedCornerShape(12.dp),
        ) {
            Text(text = if (isSubmitting) "Sending Report..." else "Submit Report", fontWeight = FontWeight.ExtraBold)
        }
        Spacer(modifier = Modifier.height(8.dp))
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun ReportReasonChips(
    selectedReason: String,
    onReasonSelected: (String) -> Unit,
) {
    FlowRow(
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        REPORT_REASONS.forEach { (key, label) ->
            val selected = selectedReason == key
            FilterChip(
                selected = selected,
                onClick = { onReasonSelected(key) },
                label = { Text(label, fontWeight = FontWeight.SemiBold) },
                colors = FilterChipDefaults.filterChipColors(
                    selectedContainerColor = VoltLime.copy(alpha = 0.2f),
                    selectedLabelColor = MaterialTheme.colorScheme.primary,
                ),
                border = FilterChipDefaults.filterChipBorder(
                    enabled = true,
                    selected = selected,
                    borderColor = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.4f),
                    selectedBorderColor = MaterialTheme.colorScheme.primary,
                ),
            )
        }
    }
}
