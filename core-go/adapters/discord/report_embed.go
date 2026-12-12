package discord

import (
	"fmt"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

const (
	colorCurrentSeason = 0xDFFF00 // Volt Lime brand accent
	colorArchiveSeason = 0xF59E0B // Amber historical archive accent
	colorSlateNeutral  = 0x64748B // Dismissed / unknown
	colorLinkedEmerald = 0x10B981 // Resync linked replacement
	colorWarningRose   = 0xF43F5E // Unlinked / error
)

func buildReportMessagePayload(report domain.HighlightReport) discordMessagePayload {
	fields := buildBaseReportFields(report)
	if strings.TrimSpace(report.Note) != "" {
		fields = append(fields, discordEmbedField{Name: "User Note", Value: truncateField(report.Note, 1000)})
	}
	return discordMessagePayload{
		Embeds: []discordEmbed{{
			Title:     fmt.Sprintf("Highlight Report #%d — %s", report.ID, formatMatchTitle(report)),
			Color:     seasonEmbedColor(report),
			Fields:    fields,
			Timestamp: report.CreatedAt.UTC().Format(time.RFC3339),
		}},
		Components: buildReportActionRows(report.ID, report.MatchID, report.ReportedVideoID, false, isVerifiedValidReport(report)),
	}
}

func buildResyncUpdatedPayload(
	report domain.HighlightReport,
	updatedMatch *domain.Match,
	trace *domain.MatchWaterfallTrace,
	excludedIDs []string,
	errMsg string,
) discordMessagePayload {
	enriched := applyUpdatedMatchToReport(report, updatedMatch)
	fields := buildBaseReportFields(enriched)
	if strings.TrimSpace(enriched.Note) != "" {
		fields = append(fields, discordEmbedField{Name: "User Note", Value: truncateField(enriched.Note, 400)})
	}
	fields = append(fields, discordEmbedField{
		Name:  "Resync Waterfall Trace",
		Value: formatWaterfallTrace(enriched, trace, excludedIDs, errMsg),
	})

	activeVid := nonEmpty(enriched.PrimaryVideoID, enriched.ReportedVideoID)
	return discordMessagePayload{
		Embeds: []discordEmbed{{
			Title:     fmt.Sprintf("Highlight Report #%d — %s", enriched.ID, formatMatchTitle(enriched)),
			Color:     resyncStatusColor(trace, errMsg),
			Fields:    fields,
			Timestamp: time.Now().UTC().Format(time.RFC3339),
		}},
		Components: buildReportActionRows(enriched.ID, enriched.MatchID, activeVid, false, isVerifiedValidReport(enriched)),
	}
}

func buildDismissedPayload(report domain.HighlightReport) discordMessagePayload {
	fields := buildBaseReportFields(report)
	fields = append(fields, discordEmbedField{
		Name:  "Operator Status",
		Value: "Dismissed — no resync triggered.",
	})
	return discordMessagePayload{
		Embeds: []discordEmbed{{
			Title:     fmt.Sprintf("Highlight Report #%d — %s (Dismissed)", report.ID, formatMatchTitle(report)),
			Color:     colorSlateNeutral,
			Fields:    fields,
			Timestamp: time.Now().UTC().Format(time.RFC3339),
		}},
		Components: buildReportActionRows(report.ID, report.MatchID, report.ReportedVideoID, true, false),
	}
}

func buildBaseReportFields(report domain.HighlightReport) []discordEmbedField {
	fields := []discordEmbedField{
		{Name: "Season / Type", Value: formatSeasonBadge(report.Season), Inline: true},
		{Name: "Kickoff", Value: formatKickoffTimestamp(report.MatchUTCDate), Inline: true},
		{Name: "Competition", Value: formatCompetition(report.CompetitionName, report.CompetitionID), Inline: true},
		{Name: "Score & Status", Value: formatScoreAndStatus(report), Inline: true},
		{Name: "Reason", Value: formatReason(report.Reason), Inline: true},
		{Name: "Match ID", Value: fmt.Sprintf("`%d`", report.MatchID), Inline: true},
		{Name: "Reported Video", Value: formatReportedVideoField(report), Inline: false},
	}
	if report.Verification != nil {
		fields = append(fields,
			discordEmbedField{Name: "Auto-Check Verdict", Value: formatVerificationSummary(*report.Verification), Inline: true},
			discordEmbedField{Name: "Unique Reporters", Value: fmt.Sprintf("%d", report.Verification.ReporterCount), Inline: true},
		)
		if report.Verification.YouTubeTitle != "" {
			fields = append(fields, discordEmbedField{
				Name:  "YouTube Video",
				Value: formatYouTubeMetadataField(*report.Verification),
			})
		}
	}
	if activeSummary := formatActiveSlotsField(report); activeSummary != "" {
		fields = append(fields, discordEmbedField{Name: "Active Match Slots", Value: activeSummary, Inline: false})
	}
	return fields
}

func isVerifiedValidReport(report domain.HighlightReport) bool {
	if report.Verification == nil {
		return false
	}
	return report.Verification.Status == "verified_ok" || report.Verification.Status == "quorum_escalation"
}

func buildReportActionRows(reportID, matchID int64, videoID string, disabled, preferDismiss bool) []discordActionRow {
	dismissStyle := 2
	if preferDismiss {
		dismissStyle = 3
	}
	return []discordActionRow{{
		Type: 1,
		Components: []discordButton{
			{
				Type:     2,
				Style:    4,
				Label:    "Re-Sync Highlight",
				CustomID: fmt.Sprintf("resync:%d:%d:%s", reportID, matchID, videoID),
				Disabled: disabled,
			},
			{
				Type:     2,
				Style:    dismissStyle,
				Label:    "Dismiss (Keep Video)",
				CustomID: fmt.Sprintf("dismiss:%d", reportID),
				Disabled: disabled,
			},
			{
				Type:  2,
				Style: 5,
				Label: "Open Match Centre",
				URL:   fmt.Sprintf("https://fc.dirzaaulia.com/match/%d", matchID),
			},
		},
	}}
}
