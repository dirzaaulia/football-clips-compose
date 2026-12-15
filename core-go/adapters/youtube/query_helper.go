package youtube

import (
	"strings"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

var queryTeamOverrides = map[string]string{
	"fc cologne":         "FC Koln",
	"1. fc cologne":      "FC Koln",
	"waasland-beveren":   "SK Beveren",
	"zulte-waregem":      "Zulte Waregem",
	"royal charleroi sc": "Charleroi",
	"cercle brugge ksv":  "Cercle Brugge",
}

// localizedHighlightKeyword returns the primary native highlight keyword for a competition.
func localizedHighlightKeyword(competitionID string) string {
	switch strings.ToUpper(strings.TrimSpace(competitionID)) {
	case "BL1", "DFB":
		return "zusammenfassung"
	case "BEL1", "DED":
		return "samenvatting"
	case "FL1":
		return "resume"
	case "SA", "CIT":
		return "sintesi"
	case "TUR1":
		return "ozet"
	case "PPL", "BRA":
		return "melhores momentos"
	case "IDN":
		return "cuplikan"
	case "SPL":
		return "ملخص"
	default:
		return "resumen"
	}
}

// cleanQueryTeamName maps verbose or legacy ESPN club names to YouTube search-friendly names.
func cleanQueryTeamName(name string) string {
	norm := strings.TrimSpace(normalizeText(name))
	if override, ok := queryTeamOverrides[norm]; ok {
		return override
	}
	return strings.ReplaceAll(norm, "-", " ")
}

// splitTeamTokens splits a normalized team name on whitespace, hyphens, and slashes.
func splitTeamTokens(teamNorm string) []string {
	return strings.FieldsFunc(teamNorm, func(r rune) bool {
		return r == ' ' || r == '-' || r == '/' || r == '.'
	})
}

// teamMatchesTitle checks whether a team matches a normalized video title using aliases and hyphen-safe tokens.
func teamMatchesTitle(titleNorm, teamNorm string) bool {
	return domain.TeamMatchesTitle(titleNorm, teamNorm)
}

// hasQualityRSSHighlight returns true only when an enriched RSS candidate is embeddable,
// valid highlight duration (45s-2400s), positive highlight, and 100% unrestricted worldwide.
func hasQualityRSSHighlight(videos []domain.VideoCandidate, match domain.Match, tax *TaxonomyRegistry) bool {
	homeNorm := normalizeText(match.HomeTeamName)
	awayNorm := normalizeText(match.AwayTeamName)
	for _, v := range videos {
		tNorm := normalizeText(v.Title)
		if !teamMatchesTitle(tNorm, homeNorm) || !teamMatchesTitle(tNorm, awayNorm) {
			continue
		}
		if tax != nil && !tax.HasPositiveHighlight(v.Title) {
			continue
		}
		if !v.IsEmbeddable {
			continue
		}
		if v.DurationSeconds > 0 && (v.DurationSeconds < 45 || v.DurationSeconds > 2400) {
			continue
		}
		reg := &domain.RegionInfo{
			Allowed:         v.AllowedCountries,
			Blocked:         v.BlockedCountries,
			WatchabilityPct: v.WatchabilityPct,
		}
		if !domain.HasBlockedCountries(reg) {
			return true
		}
	}
	return false
}
