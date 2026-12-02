package com.dirzaaulia.footballclips.ui.components.player

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.data.admob.RewardedAdManager
import com.dirzaaulia.footballclips.data.local.PreferenceManager
import kotlinx.coroutines.launch
import org.koin.core.context.GlobalContext

@Composable
internal fun ProLabPreviewBanner(
    matchId: Long,
    modifier: Modifier = Modifier,
) {
    val deps = remember {
        GlobalContext.getOrNull()?.runCatching {
            get<RewardedAdManager>() to get<PreferenceManager>()
        }?.getOrNull()
    } ?: return
    val (rewarded, prefs) = deps
    val isReady by rewarded.isRewardedReady.collectAsState()
    val unlockedSet by prefs.unlockedProPreviewMatches.collectAsState(initial = emptySet())
    if (!isReady || unlockedSet.contains(matchId.toString())) return

    val scope = rememberCoroutineScope()
    Surface(
        shape = RoundedCornerShape(10.dp),
        color = Color(0xFF0A0A0C),
        border = BorderStroke(1.dp, Color(0xFFDFFF00).copy(alpha = 0.35f)),
        modifier = modifier.fillMaxWidth(),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = "Unlock 1-Match Pro Lab Depth",
                color = Color.White,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
            )
            TextButton(
                colors = ButtonDefaults.textButtonColors(contentColor = Color(0xFFDFFF00)),
                onClick = {
                    rewarded.showRewardedForPreview(
                        onRewardEarned = {
                            scope.launch { prefs.unlockProPreviewForMatch(matchId) }
                        },
                    )
                },
            ) {
                Text(text = "Watch Ad", fontSize = 11.sp, fontWeight = FontWeight.Black)
            }
        }
    }
}
