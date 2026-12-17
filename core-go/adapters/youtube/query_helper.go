package youtube

import (
	"strings"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// localizedHighlightKeyword returns the competition's native highlight keyword from the registry.
func localizedHighlightKeyword(competitionID string) string {
	if feed, ok := domain.Feed(competitionID); ok && feed.Keyword != "" {
		return feed.Keyword
	}
	return "highlights"
}

// cleanQueryTeamName maps verbose or legacy ESPN club names to YouTube search-friendly names.
func cleanQueryTeamName(name string) string {
	norm := strings.TrimSpace(normalizeText(name))
	if override, ok := domain.SearchName(norm); ok {
		return override
	}
	return strings.ReplaceAll(norm, "-", " ")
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
