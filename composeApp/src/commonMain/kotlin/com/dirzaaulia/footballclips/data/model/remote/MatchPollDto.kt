package com.dirzaaulia.footballclips.data.model.remote

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class MotmCandidateDto(
    @SerialName("player_id") val playerId: String = "",
    @SerialName("player_name") val playerName: String = "",
    @SerialName("votes") val votes: Int = 0,
    @SerialName("pct") val pct: Double = 0.0,
)

@Serializable
data class MatchPollDto(
    @SerialName("match_id") val matchId: Long = 0L,
    @SerialName("home_votes") val homeVotes: Int = 0,
    @SerialName("draw_votes") val drawVotes: Int = 0,
    @SerialName("away_votes") val awayVotes: Int = 0,
    @SerialName("total_votes") val totalVotes: Int = 0,
    @SerialName("home_pct") val homePct: Double = 0.0,
    @SerialName("draw_pct") val drawPct: Double = 0.0,
    @SerialName("away_pct") val awayPct: Double = 0.0,
    @SerialName("user_vote") val userVote: String? = null,
    @SerialName("user_motm_player_id") val userMotmPlayerId: String? = null,
    @SerialName("already_voted") val alreadyVoted: Boolean = false,
    @SerialName("motm_candidates") val motmCandidates: List<MotmCandidateDto> = emptyList(),
)

@Serializable
internal data class PollVoteRequestDto(
    @SerialName("choice") val choice: String,
    @SerialName("device_id") val deviceId: String = "",
)

@Serializable
internal data class MotmVoteRequestDto(
    @SerialName("player_id") val playerId: String,
    @SerialName("player_name") val playerName: String,
    @SerialName("device_id") val deviceId: String = "",
)
