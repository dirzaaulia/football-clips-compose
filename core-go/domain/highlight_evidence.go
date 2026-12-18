package domain

import (
	"fmt"
	"regexp"
	"strconv"
	"strings"
)

// Rule codes for the positive-evidence checks of CheckLinkedVideo.
const (
	RuleShortForm     = "VERTICAL_SHORT"
	RuleNoEvidence    = "NO_HIGHLIGHT_EVIDENCE"
	RuleNeedsVerdict  = "NEEDS_VERDICT"
	RuleScoreMismatch = "TITLE_SCORE_MISMATCH"
	RuleRoundup       = "ROUNDUP_NOT_ONE_MATCH"
	RuleVerdict       = "VERDICT_NOT_FULL_HIGHLIGHT"
)

// VerdictFullHighlight is the only video verdict that proves a complete official match highlight.
const VerdictFullHighlight = "full_highlight"

// MinHighlightSeconds is the shortest video that counts as a match highlight without a verdict.
const MinHighlightSeconds = 75

// highlightKeywords are baseline highlight words in many languages (lowercase substrings). The taxonomy table adds more.
var highlightKeywords = []string{
	"highlight", "resumen", "resumo", "résumé", "resume", "sintesi", "özet", "ozet", "zusammenfassung",
	"samenvatting", "goals", "golos", "goles", "tore", "buts", "momentos", "best moments", "skrót", "skrot",
	"ملخص", "أهداف", "اهداف", "cuplikan", "ringkasan", "összefoglaló", "sažetak", "најбољи", "sammendrag",
	"sammanfattning", "yhteenveto", "rezumat", "hoogtepunten", "στιγμιότυπα", "φάσεις", "ハイライト", "하이라이트",
	"集锦", "recap", "mini match", "mini-match", "extended", "all goals", "alle tore", "best of", "rezumat",
}

var (
	titleScoreRE = regexp.MustCompile(`(?:^|[^\d])(\d{1,2})\s*[-:–]\s*(\d{1,2})(?:[^\d]|$)`)
	roundupRE    = regexp.MustCompile(`(?i)(jornada|matchday|md ?\d|week ?\d|spieltag|journée|giornata|kolejka|hafta|pekan|round ?\d)`)
)

// HasHighlightKeyword reports whether the title contains a baseline highlight word.
func HasHighlightKeyword(title string) bool {
	low := strings.ToLower(title)
	for _, k := range highlightKeywords {
		if strings.Contains(low, k) {
			return true
		}
	}
	return false
}

// titleScore returns the single scoreline of a title; it is not ok when there is none or more than one.
func titleScore(title string) (int, int, bool) {
	all := titleScoreRE.FindAllStringSubmatch(title, -1)
	if len(all) != 1 {
		return 0, 0, false
	}
	a, errA := strconv.Atoi(all[0][1])
	b, errB := strconv.Atoi(all[0][2])
	return a, b, errA == nil && errB == nil
}

// IsClubChannelFor reports whether the channel belongs to one of the two clubs of the match.
func IsClubChannelFor(m Match, channelHandle string) bool {
	if channelHandle == "" {
		return false
	}
	return TeamMatchesTitle(channelHandle, m.HomeTeamName) || TeamMatchesTitle(channelHandle, m.AwayTeamName)
}

// evidenceViolations holds the positive checks: a candidate must prove it is one complete match highlight.
func evidenceViolations(m Match, v LinkedVideo) []Violation {
	var out []Violation
	add := func(rule, detail string) {
		out = append(out, Violation{Rule: rule, VideoID: v.VideoID, Detail: detail})
	}
	if v.Verdict != "" && v.Verdict != VerdictFullHighlight {
		add(RuleVerdict, "video verdict: "+v.Verdict)
	}
	if v.IsShort {
		add(RuleShortForm, "vertical Short")
	}
	proven := v.Verdict == VerdictFullHighlight
	if v.DurationSeconds >= 45 && v.DurationSeconds < MinHighlightSeconds && !proven {
		add(RuleNeedsVerdict, fmt.Sprintf("%ds is under %ds without a verdict", v.DurationSeconds, MinHighlightSeconds))
	}
	if !proven && !hasEvidence(m, v) {
		add(RuleNoEvidence, "title shows no highlight word or scoreline: "+v.Title)
	}
	if mismatch, detail := scoreMismatch(m, v.Title); mismatch {
		add(RuleScoreMismatch, detail)
	}
	if !proven && roundupRE.MatchString(v.Title) && !(TeamMatchesTitle(v.Title, m.HomeTeamName) &&
		TeamMatchesTitle(v.Title, m.AwayTeamName)) {
		add(RuleRoundup, "round summary without both teams: "+v.Title)
	}
	return out
}

// longStorySeconds is the length from which a league or broadcaster upload that names a team counts as a highlight
// even without a highlight word ("X wins it LATE for Y | Powered by Toyota").
const longStorySeconds = 240

func hasEvidence(m Match, v LinkedVideo) bool {
	if v.HasKeyword || HasHighlightKeyword(v.Title) {
		return true
	}
	if IsClubChannelFor(m, v.ChannelHandle) {
		return false
	}
	home, away := TeamMatchesTitle(v.Title, m.HomeTeamName), TeamMatchesTitle(v.Title, m.AwayTeamName)
	if _, _, scored := titleScore(v.Title); scored && home && away {
		return true
	}
	return (home || away) && v.DurationSeconds >= longStorySeconds
}

// scoreMismatch compares the single scoreline of a title with the match score, in either order.
func scoreMismatch(m Match, title string) (bool, string) {
	a, b, ok := titleScore(title)
	if !ok || m.HomeScore == nil || m.AwayScore == nil {
		return false, ""
	}
	h, w := *m.HomeScore, *m.AwayScore
	if (a == h && b == w) || (a == w && b == h) {
		return false, ""
	}
	return true, fmt.Sprintf("title %d-%d, match %d-%d", a, b, h, w)
}
