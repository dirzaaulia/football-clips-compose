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
	"fc cologne":               {"koln", "koeln", "cologne"},
	"1. fc koln":               {"koln", "koeln", "cologne"},
	"waasland-beveren":         {"beveren", "sk beveren", "waasland"},
	"zulte-waregem":            {"zulte", "waregem", "essevee"},
	"royal charleroi sc":       {"charleroi", "sporting charleroi"},
	"cercle brugge ksv":        {"cercle brugge", "cercle"},
	"club brugge":              {"club brugge"},
	"raal la louviere":         {"la louviere", "raal", "louviere"},
	"antwerp":                  {"antwerp", "royal antwerp", "rafc"},
	"royal antwerp":            {"antwerp", "royal antwerp", "rafc"},
	"kv kortrijk":              {"kortrijk", "kvk"},
	"sc paderborn 07":          {"paderborn", "sc paderborn"},
	"vfb stuttgart":            {"stuttgart", "vfb stuttgart", "vfb"},
	"nk celje":                 {"celje", "nk celje"},
	"olympiacos":               {"olympiacos", "olympiakos"},
	"heerenveen":               {"heerenveen", "sc heerenveen"},
	"go ahead eagles":          {"go ahead eagles", "go ahead", "gae"},
	"psv eindhoven":            {"psv", "psv eindhoven"},
	"az alkmaar":               {"az", "az alkmaar"},
	"fc twente":                {"twente", "fc twente"},
	"fc utrecht":               {"utrecht", "fc utrecht"},
	"sv elversberg":            {"elversberg"},
	"lommel sk":                {"lommel"},
	"sint-truidense":           {"stvv", "sint-truiden", "sint truiden"},
	"oh leuven":                {"ohl", "leuven", "oud-heverlee"},
	"union st.-gilloise":       {"usg", "union sg", "saint-gilloise", "st gilloise"},
	"anderlecht":               {"rsca", "anderlecht"},
	"racing genk":              {"genk", "krc genk"},
	"sl benfica":               {"benfica", "slb"},
	"fc porto":                 {"porto", "fcp"},
	"sporting cp":              {"sporting", "scp"},
	"borussia monchengladbach": {"gladbach", "monchengladbach", "bmg"},
	"eintracht frankfurt":      {"frankfurt", "sge", "eintracht"},
	"rb leipzig":               {"leipzig", "rbl"},
	"1. fc union berlin":       {"union berlin", "union"},
	"hamburg sv":               {"hsv", "hamburger sv", "hamburg"},
	"hamburger sv":             {"hsv", "hamburger sv", "hamburg"},
	"tsg hoffenheim":           {"hoffenheim", "tsg"},
	"olympique marseille":      {"marseille", "om"},
	"olympique lyonnais":       {"lyon", "ol", "olympique lyonnais"},
	"lyon":                     {"lyon", "ol", "olympique lyonnais"},
	"stade rennais":            {"stade rennais", "rennes", "srfc"},
	"f.c. københavn":           {"kobenhavn", "copenhagen", "fck"},
	"fc kobenhavn":             {"kobenhavn", "copenhagen", "fck"},
	"red star belgrade":        {"red star", "crvena zvezda"},
	"le havre ac":              {"le havre", "hac"},
	"as monaco":                {"monaco", "as monaco"},
	"lille":                    {"lille", "losc"},
	"manchester united":        {"man utd", "man united", "manchester"},
	"nottingham forest":        {"nottm forest", "nott'm forest", "forest"},
	"brighton & hove albion":   {"brighton"},
	"afc bournemouth":          {"bournemouth"},
	"kaiserslautern":           {"kaiserslautern", "fck"},
	"1. fc kaiserslautern":     {"kaiserslautern", "fck"},
	"athletico-pr":             {"athletico", "athletico paranaense", "cap"},
	"atletico-mg":              {"atletico mg", "galo", "atletico mineiro"},
	"red bull bragantino":      {"bragantino", "rb bragantino"},
	"al hilal":                 {"al hilal", "hilal", "الهلال"},
	"al nassr":                 {"al nassr", "nassr", "النصر"},
	"al ittihad":               {"al ittihad", "ittihad", "الاتحاد"},
	"al ahli":                  {"al ahli", "ahli", "الأهلي", "الاهلي"},
	"al shabab":                {"al shabab", "shabab", "الشباب"},
	"al riyadh":                {"al riyadh", "riyadh", "الرياض"},
	"al hazem":                 {"al hazem", "hazem", "al hazm", "الحزم"},
	"al hazm":                  {"al hazm", "al hazem", "hazm", "الحزم"},
	"al ettifaq":               {"al ettifaq", "ettifaq", "الاتفاق"},
	"al qadsiah":               {"al qadsiah", "qadsiah", "القادسية"},
	"al fateh":                 {"al fateh", "fateh", "الفتح"},
	"al taawoun":               {"al taawoun", "taawoun", "التعاون"},
	"al khaleej":               {"al khaleej", "khaleej", "الخليج"},
	"al feiha":                 {"al feiha", "feiha", "الفيحاء"},
	"al okhdood":               {"al okhdood", "okhdood", "الأخدود", "الاخدود"},
	"al kholood":               {"al kholood", "kholood", "الخلود"},
	"al orobah":                {"al orobah", "orobah", "العروبة"},
	"damac":                    {"damac", "ضمك"},
	"al raed":                  {"al raed", "raed", "الرائد"},
	"al wehda":                 {"al wehda", "wehda", "الوحدة"},
	"al najma":                 {"al najma", "najma", "النجمة"},
	"neom":                     {"neom", "نيوم"},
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

func isCupOrWildcardComp(compID string) bool {
	switch strings.ToUpper(strings.TrimSpace(compID)) {
	case "FAC", "CDR", "DFB", "CIT", "EFL", "ACL", "ACL2", "SPL", "DED", "MLS", "BRA", "FRI",
		"ECL", "UNL", "CNL", "MEX1", "LIB", "SUD":
		return true
	default:
		return false
	}
}
