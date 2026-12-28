package com.dirzaaulia.footballclips.ui.components.player

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dirzaaulia.footballclips.data.local.PreferenceManager
import com.dirzaaulia.footballclips.data.model.remote.MatchPollDto
import com.dirzaaulia.footballclips.data.model.remote.PlayerRatingDto
import com.dirzaaulia.footballclips.data.repository.MatchPollRepository
import kotlinx.coroutines.launch
import org.koin.core.context.GlobalContext
import kotlin.math.roundToInt

@Composable
internal fun MatchFanPollCard(
    matchId: Long,
    homeName: String,
    awayName: String,
    playerRatings: List<PlayerRatingDto> = emptyList(),
    homeColor: Color = Color(0xFFDFFF00),
    awayColor: Color = Color(0xFF38BDF8),
    modifier: Modifier = Modifier,
) {
    val repo = remember { GlobalContext.getOrNull()?.runCatching { get<MatchPollRepository>() }?.getOrNull() }
    val prefs = remember { GlobalContext.getOrNull()?.runCatching { get<PreferenceManager>() }?.getOrNull() }
    val voterId by produceState(initialValue = "", matchId) { value = runCatching { prefs?.getStableVoterHash().orEmpty() }.getOrDefault("") }
    val loadedPoll by produceState(initialValue = MatchPollDto(matchId = matchId), matchId, voterId) {
        if (repo != null) value = repo.getMatchPoll(matchId = matchId, deviceId = voterId)
    }
    var overridePoll by remember(matchId) { mutableStateOf<MatchPollDto?>(null) }
    var votedChoice by remember(matchId) { mutableStateOf<String?>(null) }
    var votedMotm by remember(matchId) { mutableStateOf<String?>(null) }
    var voteError by remember(matchId) { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()
    val poll = overridePoll ?: loadedPoll
    val activeChoice = poll.userVote ?: votedChoice
    val activeMotm = poll.userMotmPlayerId ?: votedMotm
    Surface(
        shape = RoundedCornerShape(14.dp),
        color = Color(0xFF121316),
        border = BorderStroke(1.dp, Color.White.copy(alpha = 0.08f)),
        modifier = modifier.fillMaxWidth(),
    ) {
        Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            PollCardHeader(totalVotes = poll.totalVotes)
            PollOutcomeRow(
                poll = poll,
                homeName = homeName,
                awayName = awayName,
                homeColor = homeColor,
                awayColor = awayColor,
                activeChoice = activeChoice,
                onVote = { choice ->
                    if (activeChoice == null) {
                        submitOutcomeVote(
                            scope, repo, matchId, voterId, poll, choice, overridePoll,
                            onStart = { next -> voteError = null; votedChoice = choice; overridePoll = next },
                            onSuccess = { overridePoll = it },
                            onError = { prev, msg -> votedChoice = null; overridePoll = prev; voteError = msg },
                        )
                    }
                },
            )
            MotmVotingSection(
                poll = poll,
                playerRatings = playerRatings,
                activeMotm = activeMotm,
                onVoteMotm = { pid, pname ->
                    if (activeMotm == null) {
                        submitMotmVote(
                            scope, repo, matchId, voterId, pid, pname,
                            onStart = { voteError = null; votedMotm = pid },
                            onSuccess = { overridePoll = it },
                            onError = { msg -> votedMotm = null; voteError = msg },
                        )
                    }
                },
            )
            voteError?.let { Text(text = it, color = Color(0xFFFF2E4D), fontSize = 11.sp, fontWeight = FontWeight.SemiBold) }
        }
    }
}

private fun submitOutcomeVote(
    scope: kotlinx.coroutines.CoroutineScope,
    repo: MatchPollRepository?,
    matchId: Long,
    voterId: String,
    poll: MatchPollDto,
    choice: String,
    prevPoll: MatchPollDto?,
    onStart: (MatchPollDto) -> Unit,
    onSuccess: (MatchPollDto) -> Unit,
    onError: (MatchPollDto?, String) -> Unit,
) {
    onStart(applyOptimisticPollVote(poll, choice))
    scope.launch {
        val updated = repo?.voteMatchOutcome(matchId, choice, deviceId = voterId)
        if (updated != null) onSuccess(updated) else onError(prevPoll, "Vote failed to save. Check your connection and retry.")
    }
}

private fun submitMotmVote(
    scope: kotlinx.coroutines.CoroutineScope,
    repo: MatchPollRepository?,
    matchId: Long,
    voterId: String,
    pid: String,
    pname: String,
    onStart: () -> Unit,
    onSuccess: (MatchPollDto) -> Unit,
    onError: (String) -> Unit,
) {
    onStart()
    scope.launch {
        val updated = repo?.voteMatchMotm(matchId, pid, pname, deviceId = voterId)
        if (updated != null) onSuccess(updated) else onError("MOTM vote failed to save. Tap again to retry.")
    }
}

@Composable
private fun PollCardHeader(totalVotes: Int) {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(text = "FAN MATCH POLL", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Black)
        Text(text = "$totalVotes votes", color = Color(0xFF94A3B8), fontSize = 11.sp)
    }
}

@Composable
private fun PollOutcomeRow(
    poll: MatchPollDto,
    homeName: String,
    awayName: String,
    homeColor: Color,
    awayColor: Color,
    activeChoice: String?,
    onVote: (String) -> Unit,
) {
    val options = listOf(
        Triple("home", homeName, poll.homePct) to homeColor,
        Triple("draw", "Draw", poll.drawPct) to Color(0xFFCBD5E1),
        Triple("away", awayName, poll.awayPct) to awayColor,
    )
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        options.forEach { (triple, accent) ->
            val (key, label, pct) = triple
            val selected = activeChoice == key
            Surface(
                shape = RoundedCornerShape(10.dp),
                color = if (selected) accent.copy(alpha = 0.16f) else Color(0xFF0A0A0C),
                border = BorderStroke(1.dp, if (selected) accent else Color.White.copy(alpha = 0.1f)),
                modifier = Modifier
                    .weight(1f)
                    .minimumInteractiveComponentSize()
                    .clickable(enabled = activeChoice == null) { onVote(key) },
            ) {
                Column(modifier = Modifier.padding(horizontal = 8.dp, vertical = 7.dp)) {
                    Text(text = label, color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    Text(
                        text = if (activeChoice != null || poll.totalVotes > 0) "${pct.roundToInt()}%" else "Vote",
                        color = accent,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Black,
                    )
                }
            }
        }
    }
}

@Composable
private fun MotmVotingSection(
    poll: MatchPollDto,
    playerRatings: List<PlayerRatingDto>,
    activeMotm: String?,
    onVoteMotm: (String, String) -> Unit,
) {
    val merged = remember(poll.motmCandidates, playerRatings) {
        val byId = poll.motmCandidates.associate { it.playerId to Triple(it.playerName, it.votes, it.pct) }.toMutableMap()
        playerRatings.take(4).forEach { p -> if (!byId.containsKey(p.id)) byId[p.id] = Triple(p.name, 0, 0.0) }
        byId.entries.take(4).map { it.key to it.value }
    }
    if (merged.isEmpty()) return
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text(text = "MAN OF THE MATCH", color = Color(0xFFCBD5E1), fontSize = 11.sp, fontWeight = FontWeight.Bold)
        merged.forEach { (pid, info) ->
            val picked = activeMotm == pid
            Surface(
                shape = RoundedCornerShape(8.dp),
                color = if (picked) Color(0xFFDFFF00).copy(alpha = 0.12f) else Color(0xFF0A0A0C),
                border = BorderStroke(1.dp, if (picked) Color(0xFFDFFF00) else Color.White.copy(alpha = 0.08f)),
                modifier = Modifier
                    .fillMaxWidth()
                    .minimumInteractiveComponentSize()
                    .clickable(enabled = activeMotm == null) { onVoteMotm(pid, info.first) },
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(text = info.first, color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.SemiBold, maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
                    Text(text = "${info.second} (${info.third.roundToInt()}%)", color = Color(0xFF38BDF8), fontSize = 11.sp, fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}

private fun applyOptimisticPollVote(prev: MatchPollDto, choice: String): MatchPollDto {
    val h = prev.homeVotes + if (choice == "home") 1 else 0
    val d = prev.drawVotes + if (choice == "draw") 1 else 0
    val a = prev.awayVotes + if (choice == "away") 1 else 0
    val t = (h + d + a).coerceAtLeast(1)
    return prev.copy(
        homeVotes = h,
        drawVotes = d,
        awayVotes = a,
        totalVotes = h + d + a,
        homePct = ((h * 1000.0) / t).roundToInt() / 10.0,
        drawPct = ((d * 1000.0) / t).roundToInt() / 10.0,
        awayPct = ((a * 1000.0) / t).roundToInt() / 10.0,
        userVote = choice,
    )
}
