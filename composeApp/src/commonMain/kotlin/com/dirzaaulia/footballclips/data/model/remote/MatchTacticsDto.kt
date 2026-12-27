package com.dirzaaulia.footballclips.data.model.remote

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class TacticsTeamMetaDto(
    @SerialName("id") val id: String = "",
    @SerialName("name") val name: String = "",
    @SerialName("short_name") val shortName: String? = null,
    @SerialName("crest") val crest: String? = null,
    @SerialName("color") val color: String = "#DFFF00",
    @SerialName("alternate_color") val alternateColor: String? = null,
    @SerialName("score") val score: Int = 0,
    @SerialName("shootout_score") val shootoutScore: Int? = null,
    @SerialName("formation") val formation: String? = null,
)

@Serializable
data class VenueInfoDto(
    @SerialName("name") val name: String = "",
    @SerialName("city") val city: String = "",
    @SerialName("country") val country: String = "",
    @SerialName("capacity") val capacity: Int = 0,
    @SerialName("year_built") val yearBuilt: Int = 0,
    @SerialName("attendance") val attendance: Int = 0,
    @SerialName("source") val source: String = "",
)

@Serializable
data class OfficialInfoDto(
    @SerialName("name") val name: String = "",
    @SerialName("role") val role: String = "",
)

@Serializable
data class XGRacePointDto(
    @SerialName("minute") val minute: Int = 0,
    @SerialName("home_xg") val homeXg: Double = 0.0,
    @SerialName("away_xg") val awayXg: Double = 0.0,
)

@Serializable
data class XGSummaryDto(
    @SerialName("home") val home: Double = 0.0,
    @SerialName("away") val away: Double = 0.0,
    @SerialName("home_shots") val homeShots: Int = 0,
    @SerialName("away_shots") val awayShots: Int = 0,
    @SerialName("home_on_target") val homeOnTarget: Int = 0,
    @SerialName("away_on_target") val awayOnTarget: Int = 0,
    @SerialName("home_big_chances") val homeBigChances: Int = 0,
    @SerialName("away_big_chances") val awayBigChances: Int = 0,
    @SerialName("is_estimated") val isEstimated: Boolean = true,
)

@Serializable
data class MomentumBinDto(
    @SerialName("minute") val minute: Int = 0,
    @SerialName("label") val label: String = "",
    @SerialName("home_pressure") val homePressure: Double = 0.0,
    @SerialName("away_pressure") val awayPressure: Double = 0.0,
    @SerialName("net") val net: Double = 0.0,
)

@Serializable
data class ShotEventDto(
    @SerialName("id") val id: String = "",
    @SerialName("minute") val minute: Int = 0,
    @SerialName("clock") val clock: String = "",
    @SerialName("period") val period: Int = 1,
    @SerialName("side") val side: String = "home",
    @SerialName("team_name") val teamName: String = "",
    @SerialName("player") val player: String = "",
    @SerialName("assist") val assist: String? = null,
    @SerialName("x") val x: Double = 50.0,
    @SerialName("y") val y: Double = 50.0,
    @SerialName("target_x") val targetX: Double? = null,
    @SerialName("target_y") val targetY: Double? = null,
    @SerialName("goal_y") val goalY: Double? = null,
    @SerialName("xg") val xg: Double = 0.0,
    @SerialName("is_goal") val isGoal: Boolean = false,
    @SerialName("is_on_target") val isOnTarget: Boolean = false,
    @SerialName("is_big_chance") val isBigChance: Boolean = false,
    @SerialName("outcome") val outcome: String = "",
    @SerialName("body_part") val bodyPart: String = "",
)

@Serializable
data class PassNodeDto(
    @SerialName("id") val id: String = "",
    @SerialName("name") val name: String = "",
    @SerialName("jersey") val jersey: String? = null,
    @SerialName("role") val role: String? = null,
    @SerialName("x") val x: Double = 50.0,
    @SerialName("y") val y: Double = 50.0,
    @SerialName("touches") val touches: Int = 0,
    @SerialName("avg_xg_chain") val avgXgChain: Double = 0.0,
)

@Serializable
data class PassLinkDto(
    @SerialName("from_id") val fromId: String = "",
    @SerialName("to_id") val toId: String = "",
    @SerialName("from_name") val fromName: String = "",
    @SerialName("to_name") val toName: String = "",
    @SerialName("count") val count: Int = 0,
)

@Serializable
data class PassNetworkSideDto(
    @SerialName("available") val available: Boolean = false,
    @SerialName("total_passes_analyzed") val totalPassesAnalyzed: Int = 0,
    @SerialName("nodes") val nodes: List<PassNodeDto> = emptyList(),
    @SerialName("links") val links: List<PassLinkDto> = emptyList(),
)

@Serializable
data class PassNetworkPairDto(
    @SerialName("home") val home: PassNetworkSideDto = PassNetworkSideDto(),
    @SerialName("away") val away: PassNetworkSideDto = PassNetworkSideDto(),
)

@Serializable
data class ZoneCellDto(
    @SerialName("col") val col: Int = 0,
    @SerialName("row") val row: Int = 0,
    @SerialName("label") val label: String = "",
    @SerialName("home_share") val homeShare: Double = 50.0,
    @SerialName("events_count") val eventsCount: Int = 0,
    @SerialName("is_zone14") val isZone14: Boolean = false,
)

@Serializable
data class ZoneControlDto(
    @SerialName("available") val available: Boolean = false,
    @SerialName("zone14_home_pct") val zone14HomePct: Double = 50.0,
    @SerialName("zone14_away_pct") val zone14AwayPct: Double = 50.0,
    @SerialName("field_tilt_home_pct") val fieldTiltHomePct: Double = 50.0,
    @SerialName("final_third_entries_home") val finalThirdEntriesHome: Int = 0,
    @SerialName("final_third_entries_away") val finalThirdEntriesAway: Int = 0,
    @SerialName("cells") val cells: List<ZoneCellDto> = emptyList(),
)

@Serializable
data class HeatmapPointDto(
    @SerialName("x") val x: Double = 50.0,
    @SerialName("y") val y: Double = 50.0,
    @SerialName("side") val side: String = "home",
    @SerialName("weight") val weight: Double = 0.0,
    @SerialName("minute") val minute: Int = 0,
)

@Serializable
data class TeamStatRowDto(
    @SerialName("key") val key: String = "",
    @SerialName("label") val label: String = "",
    @SerialName("home_value") val homeValue: String = "",
    @SerialName("away_value") val awayValue: String = "",
    @SerialName("home_numeric") val homeNumeric: Double? = null,
    @SerialName("away_numeric") val awayNumeric: Double? = null,
)

@Serializable
data class PlayerRatingDto(
    @SerialName("id") val id: String = "",
    @SerialName("name") val name: String = "",
    @SerialName("jersey") val jersey: String? = null,
    @SerialName("position") val position: String? = null,
    @SerialName("formation_place") val formationPlace: Int? = null,
    @SerialName("side") val side: String = "home",
    @SerialName("starter") val starter: Boolean = true,
    @SerialName("rating") val rating: Double = 6.0,
    @SerialName("is_estimated") val isEstimated: Boolean = true,
    @SerialName("goals") val goals: Int = 0,
    @SerialName("assists") val assists: Int = 0,
    @SerialName("shots") val shots: Int = 0,
    @SerialName("shots_on_target") val shotsOnTarget: Int = 0,
    @SerialName("saves") val saves: Int = 0,
    @SerialName("xg") val xg: Double = 0.0,
    @SerialName("passes") val passes: Int = 0,
    @SerialName("tackles") val tackles: Int = 0,
    @SerialName("fouls_committed") val foulsCommitted: Int = 0,
    @SerialName("yellow_cards") val yellowCards: Int = 0,
    @SerialName("red_cards") val redCards: Int = 0,
)

@Serializable
data class TacticalKeyEventDto(
    @SerialName("id") val id: String = "",
    @SerialName("minute") val minute: Int = 0,
    @SerialName("clock") val clock: String = "",
    @SerialName("period") val period: Int = 1,
    @SerialName("side") val side: String = "home",
    @SerialName("type") val type: String = "",
    @SerialName("type_text") val typeText: String = "",
    @SerialName("player") val player: String = "",
    @SerialName("assist") val assist: String? = null,
    @SerialName("text") val text: String = "",
    @SerialName("x") val x: Double? = null,
    @SerialName("y") val y: Double? = null,
    @SerialName("xg") val xg: Double? = null,
)

@Serializable
data class AiTacticalBriefDto(
    @SerialName("source") val source: String = "deterministic_grounded",
    @SerialName("headline") val headline: String = "",
    @SerialName("summary") val summary: String = "",
    @SerialName("key_points") val keyPoints: List<String> = emptyList(),
    @SerialName("generated_at") val generatedAt: String = "",
)

@Serializable
data class MatchTacticsDto(
    @SerialName("match_id") val matchId: Long = 0L,
    @SerialName("competition_code") val competitionCode: String = "",
    @SerialName("status") val status: String = "TIMED",
    @SerialName("home_team") val homeTeam: TacticsTeamMetaDto = TacticsTeamMetaDto(),
    @SerialName("away_team") val awayTeam: TacticsTeamMetaDto = TacticsTeamMetaDto(),
    @SerialName("data_tier") val dataTier: String = "TIER_3_BASIC",
    @SerialName("xg_model_version") val xgModelVersion: String = "fc-spatial-logit-v1",
    @SerialName("xg_summary") val xgSummary: XGSummaryDto = XGSummaryDto(),
    @SerialName("momentum_bins") val momentumBins: List<MomentumBinDto> = emptyList(),
    @SerialName("shot_map") val shotMap: List<ShotEventDto> = emptyList(),
    @SerialName("pass_network") val passNetwork: PassNetworkPairDto = PassNetworkPairDto(),
    @SerialName("zone_control") val zoneControl: ZoneControlDto = ZoneControlDto(),
    @SerialName("heatmap_points") val heatmapPoints: List<HeatmapPointDto> = emptyList(),
    @SerialName("team_stats") val teamStats: List<TeamStatRowDto> = emptyList(),
    @SerialName("player_ratings") val playerRatings: List<PlayerRatingDto> = emptyList(),
    @SerialName("key_events") val keyEvents: List<TacticalKeyEventDto> = emptyList(),
    @SerialName("xg_race") val xgRace: List<XGRacePointDto> = emptyList(),
    @SerialName("venue") val venue: VenueInfoDto? = null,
    @SerialName("officials") val officials: List<OfficialInfoDto> = emptyList(),
    @SerialName("ai_tactical_brief") val aiTacticalBrief: AiTacticalBriefDto = AiTacticalBriefDto(),
    @SerialName("generated_at") val generatedAt: String = "",
)
