package com.dirzaaulia.footballclips.util

import com.dirzaaulia.footballclips.domain.model.Match

object MatchAnalysisUtils {

    fun isUpcoming(match: Match): Boolean {
        val s = match.status.uppercase()
        return s != "FINISHED" && s != "IN_PLAY" && s != "PAUSED" && s != "LIVE"
    }

    fun isLive(match: Match): Boolean {
        val s = match.status.uppercase()
        return s == "IN_PLAY" || s == "PAUSED" || s == "LIVE"
    }

    fun isFinished(match: Match): Boolean {
        return match.status.uppercase() == "FINISHED"
    }

    fun getSummaryOrPreview(match: Match): String? {
        val home = match.homeTeamName.ifBlank { "Home Team" }
        val away = match.awayTeamName.ifBlank { "Away Team" }

        if (!match.editorialStory.isNullOrBlank() && match.editorialStory.length > 30) {
            val defaultTitle = if (isUpcoming(match)) "Match Preview: $home vs $away" else "Match Summary: $home vs $away"
            val headline = "### ${match.editorialHeadline?.takeIf { it.isNotBlank() } ?: defaultTitle}\n\n"
            val source = if (!match.editorialSource.isNullOrBlank()) "\n\n*Source: ${match.editorialSource}.*" else ""
            return "$headline${match.editorialStory}$source"
        }

        if (!isUpcoming(match) && !match.recapAnalysis.isNullOrBlank() && match.recapAnalysis.length > 50) {
            return match.recapAnalysis
        }

        return null
    }
}
