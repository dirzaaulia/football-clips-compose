package com.dirzaaulia.footballclips.ui.components.common

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.dirzaaulia.footballclips.data.local.PreferenceManager
import kotlinx.coroutines.launch
import org.koin.mp.KoinPlatform

@Composable
internal fun NotificationTopicsInlineSection(
    modifier: Modifier = Modifier,
) {
    val isPreview = LocalInspectionMode.current
    val preferenceManager = remember(isPreview) {
        if (isPreview) null else runCatching { KoinPlatform.getKoin().get<PreferenceManager>() }.getOrNull()
    }
    val coroutineScope = rememberCoroutineScope()
    val highlightsReady by (preferenceManager?.notifyHighlights?.collectAsStateWithLifecycle(initialValue = true)
        ?: remember { mutableStateOf(true) })
    val kickoffAndWhistle by (preferenceManager?.notifyKickoffWhistle?.collectAsStateWithLifecycle(initialValue = true)
        ?: remember { mutableStateOf(true) })
    val goalAlerts by (preferenceManager?.notifyLiveGoals?.collectAsStateWithLifecycle(initialValue = true)
        ?: remember { mutableStateOf(true) })
    PushTopicsCard(
        highlightsReady = highlightsReady,
        kickoffAndWhistle = kickoffAndWhistle,
        goalAlerts = goalAlerts,
        onToggleHighlights = { v -> coroutineScope.launch { preferenceManager?.setNotifyHighlights(v) } },
        onToggleKickoff = { v -> coroutineScope.launch { preferenceManager?.setNotifyKickoffWhistle(v) } },
        onToggleGoals = { v -> coroutineScope.launch { preferenceManager?.setNotifyLiveGoals(v) } },
        modifier = modifier,
    )
}

@Composable
private fun PushTopicsCard(
    highlightsReady: Boolean,
    kickoffAndWhistle: Boolean,
    goalAlerts: Boolean,
    onToggleHighlights: (Boolean) -> Unit,
    onToggleKickoff: (Boolean) -> Unit,
    onToggleGoals: (Boolean) -> Unit,
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.45f),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f)),
    ) {
        Column(modifier = Modifier.padding(12.dp)) {
            PushTopicsHeader()
            Spacer(modifier = Modifier.height(6.dp))
            TopicToggleItem("Highlights Ready", highlightsReady, onToggleHighlights)
            TopicToggleItem("Kickoff & Whistle", kickoffAndWhistle, onToggleKickoff)
            TopicToggleItem("Live Goal Alerts", goalAlerts, onToggleGoals)
        }
    }
}

@Composable
private fun PushTopicsHeader() {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Icon(Icons.Rounded.Notifications, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(18.dp))
        Text("Push Topics", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
    }
}

@Composable
private fun TopicToggleItem(
    label: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(vertical = 2.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.bodySmall,
            fontWeight = FontWeight.Medium,
            color = MaterialTheme.colorScheme.onSurface,
        )
        Switch(checked = checked, onCheckedChange = onCheckedChange)
    }
}
