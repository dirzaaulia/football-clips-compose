package discord

import (
	"fmt"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func applyUpdatedMatchToReport(report domain.HighlightReport, match *domain.Match) domain.HighlightReport {
	if match == nil {
		return report
	}
	report.HomeTeamName = nonEmpty(match.HomeTeamName, report.HomeTeamName)
	report.AwayTeamName = nonEmpty(match.AwayTeamName, report.AwayTeamName)
	report.CompetitionName = nonEmpty(match.CompetitionName, report.CompetitionName)
	report.CompetitionID = nonEmpty(match.CompetitionID, report.CompetitionID)
	if match.Season > 0 {
		report.Season = match.Season
	}
	if !match.UTCDate.IsZero() {
		ts := match.UTCDate
		report.MatchUTCDate = &ts
	}
	report.MatchStatus = nonEmpty(match.Status, report.MatchStatus)
	report.HomeScore = match.HomeScore
	report.AwayScore = match.AwayScore
	report.PrimaryVideoID = derefString(match.HighlightVideoID)
	report.BackupVideoID = derefString(match.BackupHighlightVideoID)
	report.PrimaryRegionInfo = match.RegionInfo
	report.BackupRegionInfo = match.BackupRegionInfo
	report.HighlightVideos = match.HighlightVideos
	return report
}

func formatMatchTitle(report domain.HighlightReport) string {
	title := strings.TrimSpace(fmt.Sprintf("%s vs %s", report.HomeTeamName, report.AwayTeamName))
	if title == "vs" {
		return fmt.Sprintf("Match #%d", report.MatchID)
	}
	return title
}

func seasonEmbedColor(report domain.HighlightReport) int {
	if report.Season <= 0 {
		return colorSlateNeutral
	}
	if report.IsHistoricalArchive() {
		return colorArchiveSeason
	}
	return colorCurrentSeason
}

func resyncStatusColor(trace *domain.MatchWaterfallTrace, errMsg string) int {
	if errMsg != "" {
		return colorWarningRose
	}
	if trace != nil && (trace.Outcome == "LINKED" || trace.Outcome == "OPTIMAL_LINKED") {
		return colorLinkedEmerald
	}
	if trace != nil && trace.Outcome == "BACKUP_CLEARED" {
		return colorCurrentSeason
	}
	return colorWarningRose
}

func formatSeasonBadge(season int) string {
	if season <= 0 {
		return "Unknown Season"
	}
	span := fmt.Sprintf("%d/%02d", season, (season+1)%100)
	if season < domain.CurrentActiveSeason {
		return fmt.Sprintf("Historical Archive (%s)", span)
	}
	return fmt.Sprintf("Current Season (%s)", span)
}

func formatKickoffTimestamp(utcDate *time.Time) string {
	if utcDate == nil || utcDate.IsZero() {
		return "Unknown"
	}
	unix := utcDate.UTC().Unix()
	return fmt.Sprintf("<t:%d:F> (<t:%d:R>)", unix, unix)
}

func formatCompetition(name, code string) string {
	cleanName := nonEmpty(name, "Unknown")
	cleanCode := strings.TrimSpace(code)
	if cleanCode != "" && !strings.Contains(cleanName, cleanCode) {
		return fmt.Sprintf("%s (%s)", cleanName, cleanCode)
	}
	return cleanName
}

func formatScoreAndStatus(report domain.HighlightReport) string {
	status := nonEmpty(report.MatchStatus, "UNKNOWN")
	if report.HomeScore != nil && report.AwayScore != nil {
		return fmt.Sprintf("%d - %d (%s)", *report.HomeScore, *report.AwayScore, status)
	}
	return status
}

func formatReportedVideoField(report domain.HighlightReport) string {
	slot, reg := resolveReportedSlotAndRegion(report)
	meta := formatRegionSummary(reg)
	return fmt.Sprintf("[%s](https://youtu.be/%s) · **%s**%s", report.ReportedVideoID, report.ReportedVideoID, slot, meta)
}

func resolveReportedSlotAndRegion(report domain.HighlightReport) (string, *domain.RegionInfo) {
	switch report.ReportedVideoID {
	case "":
		return "None", nil
	case report.PrimaryVideoID:
		return "Primary Slot", report.PrimaryRegionInfo
	case report.BackupVideoID:
		return "Backup Slot", report.BackupRegionInfo
	default:
		if report.PrimaryVideoID != "" {
			return "Already Replaced", nil
		}
		return "Unlinked", nil
	}
}

func formatActiveSlotsField(report domain.HighlightReport) string {
	var parts []string
	if report.PrimaryVideoID != "" {
		parts = append(parts, fmt.Sprintf("Primary: [%s](https://youtu.be/%s)%s",
			report.PrimaryVideoID, report.PrimaryVideoID, formatRegionSummary(report.PrimaryRegionInfo)))
	}
	if report.BackupVideoID != "" {
		parts = append(parts, fmt.Sprintf("Backup: [%s](https://youtu.be/%s)%s",
			report.BackupVideoID, report.BackupVideoID, formatRegionSummary(report.BackupRegionInfo)))
	}
	combined := computeCombinedWW(report)
	if combined > 0 {
		parts = append(parts, fmt.Sprintf("Combined Coverage: **%.1f%% Worldwide**", combined))
	}
	return strings.Join(parts, "\n")
}

func formatRegionSummary(reg *domain.RegionInfo) string {
	if reg == nil {
		return ""
	}
	ww := reg.WatchabilityPct
	if ww <= 0 {
		ww = domain.CalculateWorldwideWatchability(reg)
	}
	embed := "Non-Embed"
	if reg.Embeddable == nil || *reg.Embeddable {
		embed = "Embeddable"
	}
	return fmt.Sprintf(" (%.0f%% WW · %s)", ww, embed)
}

func computeCombinedWW(report domain.HighlightReport) float64 {
	var regs []*domain.RegionInfo
	if report.PrimaryRegionInfo != nil {
		regs = append(regs, report.PrimaryRegionInfo)
	}
	if report.BackupRegionInfo != nil {
		regs = append(regs, report.BackupRegionInfo)
	}
	for _, v := range report.HighlightVideos {
		if v.YouTubeRegionInfo != nil {
			regs = append(regs, v.YouTubeRegionInfo)
		}
	}
	if len(regs) == 0 {
		return 0
	}
	return domain.CombinedVideosWatchabilityPct(regs)
}

func formatWaterfallTrace(
	report domain.HighlightReport,
	trace *domain.MatchWaterfallTrace,
	excludedIDs []string,
	errMsg string,
) string {
	if errMsg != "" {
		return truncateField(fmt.Sprintf("**Outcome**: ERROR\n**Error**: %s\n**Excluded**: `%s`",
			errMsg, strings.Join(excludedIDs, ", ")), 1000)
	}
	if trace == nil {
		return "Trace unavailable."
	}
	lines := []string{
		fmt.Sprintf("**Outcome**: `%s` (%dms)", trace.Outcome, trace.DurationMs),
		fmt.Sprintf("**Discovery**: %d channel(s) -> %d valid candidate(s)", len(trace.ChannelsSearched), len(trace.Candidates)),
	}
	if trace.LinkedVideoID != nil && *trace.LinkedVideoID != "" {
		lines = append(lines, fmt.Sprintf("**Linked Primary**: [%s](https://youtu.be/%s) (%.1f%% WW)",
			*trace.LinkedVideoID, *trace.LinkedVideoID, trace.GlobalWatchabilityPct))
	} else {
		lines = append(lines, "**Primary Slot**: Unlinked (background sweep active)")
	}
	if report.BackupVideoID != "" {
		lines = append(lines, fmt.Sprintf("**Linked Backup**: [%s](https://youtu.be/%s)%s",
			report.BackupVideoID, report.BackupVideoID, formatRegionSummary(report.BackupRegionInfo)))
	}
	if len(excludedIDs) > 0 {
		lines = append(lines, fmt.Sprintf("**Excluded IDs**: `%s`", strings.Join(excludedIDs, ", ")))
	}
	return truncateField(strings.Join(lines, "\n"), 1000)
}

func truncateField(s string, maxLen int) string {
	if len(s) <= maxLen {
		return s
	}
	return s[:maxLen-3] + "..."
}

func formatVerificationSummary(v domain.ReportVerification) string {
	switch v.Status {
	case "broken":
		return "BROKEN / UNPLAYABLE"
	case "possible_mismatch":
		return "POSSIBLE MISMATCH"
	case "quorum_escalation":
		return "VERIFIED OK (2+ Reporters)"
	case "verified_ok":
		return "VERIFIED OK"
	default:
		return "UNVERIFIED"
	}
}

func formatYouTubeMetadataField(v domain.ReportVerification) string {
	ch := strings.TrimSpace(v.YouTubeAuthor)
	if ch == "" {
		ch = "Unknown"
	}
	return fmt.Sprintf("**%s**\nChannel: `%s`", truncateField(v.YouTubeTitle, 180), ch)
}

func derefString(ptr *string) string {
	if ptr == nil {
		return ""
	}
	return *ptr
}
