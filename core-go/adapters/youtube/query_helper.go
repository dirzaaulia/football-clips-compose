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

var youtubeTeamAliases = map[string][]string{
	"fc cologne":         {"koln", "koeln", "cologne"},
	"1. fc koln":         {"koln", "koeln", "cologne"},
	"waasland-beveren":   {"beveren", "sk beveren", "waasland"},
	"zulte-waregem":      {"zulte", "waregem", "essevee"},
	"royal charleroi sc": {"charleroi", "sporting charleroi"},
	"cercle brugge ksv":  {"cercle brugge", "cercle"},
	"club brugge":        {"club brugge"},
	"sv elversberg":      {"elversberg"},
	"lommel sk":          {"lommel"},
	"sint-truidense":     {"stvv", "sint-truiden", "sint truiden"},
	"oh leuven":          {"ohl", "leuven", "oud-heverlee"},
	"union st.-gilloise": {"usg", "union sg", "saint-gilloise", "st gilloise"},
	"anderlecht":         {"rsca", "anderlecht"},
	"racing genk":        {"genk", "krc genk"},
	"sl benfica":         {"benfica", "slb"},
	"fc porto":           {"porto", "fcp"},
	"sporting cp":        {"sporting", "scp"},
	"borussia monchengladbach": {"gladbach", "monchengladbach", "bmg"},
	"eintracht frankfurt":      {"frankfurt", "sge", "eintracht"},
	"rb leipzig":               {"leipzig", "rbl"},
	"olympique marseille":      {"marseille", "om"},
	"olympique lyonnais":       {"lyon", "ol"},
	"lille":                    {"lille", "losc"},
	"manchester united":        {"man utd", "man united", "manchester"},
	"nottingham forest":        {"nottm forest", "nott'm forest", "forest"},
	"brighton & hove albion":   {"brighton"},
	"afc bournemouth":          {"bournemouth"},
	"kaiserslautern":           {"kaiserslautern", "fck"},
	"1. fc kaiserslautern":     {"kaiserslautern", "fck"},
	"athletico-pr":             {"athletico", "athletico paranaense", "cap"},
	"atletico-mg":              {"atletico mg", "galo", "atletico mineiro"},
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
	if strings.Contains(titleNorm, teamNorm) {
		return true
	}
	if aliases, ok := youtubeTeamAliases[teamNorm]; ok {
		for _, alias := range aliases {
			if strings.Contains(titleNorm, alias) {
				return true
			}
		}
		return false
	}
	for _, w := range splitTeamTokens(teamNorm) {
		if len(w) >= 4 && strings.Contains(titleNorm, w) {
			return true
		}
	}
	return false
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
