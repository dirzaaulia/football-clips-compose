package aigw

import (
	"fmt"
	"regexp"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

var scoreOrWeekSignalRx = regexp.MustCompile(`(\b\d{1,2}\s*[-:]\s*\d{1,2}\b|\bweek\s+\d+\b|\bmatchday\s+\d+\b|\bjornada\s+\d+\b|\bspieltag\s+\d+\b)`)

func findChosenCandidate(candidates []domain.VideoCandidate, sel aiSelectionJSON) (domain.VideoCandidate, bool) {
	for _, c := range candidates {
		if sel.VideoID != "" && c.VideoID == sel.VideoID {
			return c, true
		}
	}
	if sel.SelectedIndex >= 0 && sel.SelectedIndex < len(candidates) {
		return candidates[sel.SelectedIndex], true
	}
	return domain.VideoCandidate{}, false
}

// IsSafeHighlightCandidate checks hard time, duration, and non-highlight exclusion gates.
func IsSafeHighlightCandidate(match domain.Match, cand domain.VideoCandidate) bool {
	if cand.PublishedAt != nil && !match.UTCDate.IsZero() && cand.PublishedAt.Before(match.UTCDate.Add(30*time.Minute)) {
		return false
	}
	if cand.DurationSeconds > 0 && (cand.DurationSeconds < 45 || cand.DurationSeconds > 2400) {
		return false
	}
	tLower := strings.ToLower(cand.Title)
	return !strings.Contains(tLower, "#shorts") && !strings.Contains(tLower, "/shorts") &&
		!isPreMatchOrNonHighlight(tLower) && !domain.IsNonFootballTitle(cand.Title)
}

// IsValidHighlightCandidate checks whether a candidate satisfies all deterministic highlight gates.
func IsValidHighlightCandidate(match domain.Match, cand domain.VideoCandidate) bool {
	if !IsSafeHighlightCandidate(match, cand) {
		return false
	}
	tLower := strings.ToLower(cand.Title)
	tNorm := normalizeText(cand.Title)
	if !matchesTeam(tLower, strings.ToLower(match.HomeTeamName)) || !matchesTeam(tLower, strings.ToLower(match.AwayTeamName)) {
		return false
	}
	if hasHighlightSignal(tNorm) {
		return true
	}
	return cand.Tier == 1 && cand.DurationSeconds >= 60 && cand.DurationSeconds <= 900 && scoreOrWeekSignalRx.MatchString(tNorm)
}

func hasHighlightSignal(tNorm string) bool {
	keywords := []string{
		"highlight", "resumen", "resume", "resumo", "melhores momentos", "compacto", "lances",
		"mejores jugadas", "cuplikan", "sintesi", "samenvatting", "hoogtepunten",
		"zusammenfassung", "spielbericht", "temps forts", "goals", "goles",
		"tore", "buts", "ozet", "recap", "extended",
		"ملخص", "أهداف", "ハイライト", "하이라이트",
	}
	for _, kw := range keywords {
		if strings.Contains(tNorm, kw) {
			return true
		}
	}
	return false
}

func (c *Client) evaluateDeterministic(
	match domain.Match,
	candidates []domain.VideoCandidate,
) *domain.CandidateEvaluation {
	var bestCand *domain.VideoCandidate
	bestScore := -1.0

	for _, cand := range candidates {
		if !IsValidHighlightCandidate(match, cand) {
			continue
		}
		score := scoreDeterministicCandidate(cand)
		if score > bestScore {
			bestScore = score
			candCopy := cand
			bestCand = &candCopy
		}
	}

	if bestCand != nil && bestScore > 0 {
		return &domain.CandidateEvaluation{
			VideoID:   bestCand.VideoID,
			Verdict:   "ACCEPTED",
			Score:     int(bestScore),
			Reason:    fmt.Sprintf("Optimal highlight candidate selected (score: %.0f, reach: %.1f%%)", bestScore, bestCand.WatchabilityPct),
			Evaluator: "DETERMINISTIC_SCORER",
		}
	}

	return &domain.CandidateEvaluation{
		VideoID:   candidates[0].VideoID,
		Verdict:   "REJECTED",
		Score:     30,
		Reason:    "Candidates failed official highlight validation criteria",
		Evaluator: "DETERMINISTIC_FALLBACK",
	}
}
