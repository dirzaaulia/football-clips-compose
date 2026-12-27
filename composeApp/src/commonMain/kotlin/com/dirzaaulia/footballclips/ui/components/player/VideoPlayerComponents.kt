package com.dirzaaulia.footballclips.ui.components.player

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ShoppingBag
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.dirzaaulia.footballclips.data.model.HighlightUiItem
import com.dirzaaulia.footballclips.ui.components.affiliate.MatchDayGearRow
import com.dirzaaulia.footballclips.util.MatchAnalysisUtils
import com.dirzaaulia.footballclips.util.resolveDistinctTeamColors
import com.dirzaaulia.footballclips.util.toLegibleColor

@Composable
internal fun VideoMetadata(
    item: HighlightUiItem,
    isSpoilerFree: Boolean = false,
    isScoreRevealed: Boolean = !isSpoilerFree,
    onRevealClick: () -> Unit = {},
    isMerchandiseEnabled: Boolean = true,
    hasVideo: Boolean = true,
    onUpgradeToPro: (() -> Unit)? = null,
    onReportClick: (() -> Unit)? = null,
    modifier: Modifier = Modifier,
) {
    val meta = remember(item) { resolveMetadata(item) } ?: return
    val isGuarded = isSpoilerFree && !isScoreRevealed
    val match = (item as? HighlightUiItem.OracleMatch)?.match
    val (hColor, aColor) = resolveDistinctTeamColors(
        match?.homeColor?.toLegibleColor(Color(0xFF7098F8)),
        match?.awayColor?.toLegibleColor(Color(0xFF4FC3F7)),
    )

    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(14.dp)) {
        if (hasVideo) {
            VideoMetadataHeader(
                leagueName = meta.leagueName,
                date = meta.date,
                title = meta.title,
                item = item,
                onReportClick = onReportClick,
            )
            if (meta.scoreText != null && meta.homeCrest != null && meta.awayCrest != null) {
                VideoMetadataTeamsRow(
                    homeName = match?.homeTeamName.orEmpty(),
                    homeCrest = meta.homeCrest,
                    homeScore = meta.homeScore,
                    awayName = match?.awayTeamName.orEmpty(),
                    awayCrest = meta.awayCrest,
                    awayScore = meta.awayScore,
                    homePenalties = match?.homePenalties,
                    awayPenalties = match?.awayPenalties,
                    homeColor = hColor,
                    awayColor = aColor,
                    isSpoilerFree = isGuarded,
                    onRevealClick = onRevealClick,
                )
            }
        }
        if (!meta.recapAnalysis.isNullOrBlank() && !isGuarded) {
            VideoMetadataAnalysis(
                item = item,
                recapAnalysis = meta.recapAnalysis,
                isSpoilerFree = false,
                onRevealClick = onRevealClick,
            )
        }
        if (item is HighlightUiItem.OracleMatch && !(isGuarded && !hasVideo)) {
            MatchTacticalBoxscore(
                match = item.match,
                isSpoilerFree = isGuarded,
                onUpgradeToPro = onUpgradeToPro,
            )
        }
        VideoMetadataMerchandise(item = item, isMerchandiseEnabled = isMerchandiseEnabled)
    }
}

@Composable
private fun VideoMetadataMerchandise(
    item: HighlightUiItem,
    isMerchandiseEnabled: Boolean,
) {
    if (!isMerchandiseEnabled) return
    val content: @Composable () -> Unit = when (item) {
        is HighlightUiItem.OracleMatch -> {
            {
                MatchDayGearRow(
                    homeTeamName = item.match.homeTeamName,
                    homeTeamCrest = item.match.homeTeamCrest,
                    awayTeamName = item.match.awayTeamName,
                    awayTeamCrest = item.match.awayTeamCrest,
                )
            }
        }
        else -> null
    } ?: return

    MatchCentreSectionCard(title = "Official Team Gear", icon = Icons.Default.ShoppingBag) {
        content()
    }
}

internal data class MetadataValues(
    val title: String,
    val leagueName: String,
    val date: String,
    val recapAnalysis: String?,
    val homeCrest: String?,
    val awayCrest: String?,
    val homeScore: Int?,
    val awayScore: Int?,
    val scoreText: String?,
)

private fun resolveMetadata(item: HighlightUiItem): MetadataValues? = when (item) {
    is HighlightUiItem.OracleMatch -> {
        val score = if (item.match.homeScore != null && item.match.awayScore != null) {
            "${item.match.homeScore} - ${item.match.awayScore}"
        } else {
            null
        }
        MetadataValues(
            title = "${item.match.homeTeamName} vs ${item.match.awayTeamName}",
            leagueName = item.match.competitionName,
            date = item.match.formattedLocalKickoff,
            recapAnalysis = MatchAnalysisUtils.getSummaryOrPreview(item.match),
            homeCrest = item.match.homeTeamCrest,
            awayCrest = item.match.awayTeamCrest,
            homeScore = item.match.homeScore,
            awayScore = item.match.awayScore,
            scoreText = score,
        )
    }
    else -> null
}
