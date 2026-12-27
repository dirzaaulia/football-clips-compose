package domain

import (
	"fmt"
	"strings"
)

var falseComebackPhrases = []string{
	"came from behind",
	"come from behind",
	"comeback victory",
	"comeback win",
	"fought back from behind",
	"rallied from behind",
}

// ValidateAgainstFacts checks deterministic factual invariants on a generated match report
// against the verified ESPN fact sheet (final score, scorer, comeback claim, duplicates, headings).
func (f MatchFactSheet) ValidateAgainstFacts(a *EditorialArticle) error {
	if a == nil {
		return fmt.Errorf("article is nil")
	}
	combined := strings.ToLower(a.Title + " " + a.Subtitle + " " + a.Excerpt + " " + strings.Join(a.Content, " "))
	if !containsScoreline(combined, f.HomeScore, f.AwayScore) {
		return fmt.Errorf("article missing verified final score %d-%d", f.HomeScore, f.AwayScore)
	}
	if len(f.Goals) > 0 && !containsAnyScorerSurname(combined, f.Goals) {
		return fmt.Errorf("article does not mention any verified goalscorer")
	}
	if winnerNeverTrailed(f) {
		for _, phrase := range falseComebackPhrases {
			if strings.Contains(combined, phrase) {
				return fmt.Errorf("article falsely claims %q even though the winner never trailed", phrase)
			}
		}
	}
	if err := checkHeadingAndParagraphIntegrity(a.Content); err != nil {
		return err
	}
	return nil
}

var closingHeadingTokens = []string{
	"conclusion",
	"final verdict",
	"match summary",
	"final whistle",
	"post-match reflections",
	"post match reflections",
	"what it means",
}

func checkHeadingAndParagraphIntegrity(paragraphs []string) error {
	seenPrefixes := map[string]bool{}
	h2Count := 0
	closingCount := 0
	for _, p := range paragraphs {
		trimmed := strings.TrimSpace(p)
		if trimmed == "" {
			continue
		}
		if (strings.HasPrefix(trimmed, "## ") || strings.HasPrefix(trimmed, "### ")) && strings.Contains(trimmed, "\n") {
			return fmt.Errorf("heading element must not contain embedded newlines")
		}
		if strings.HasPrefix(trimmed, "## ") {
			h2Count++
			lowH := strings.ToLower(trimmed)
			for _, tok := range closingHeadingTokens {
				if strings.Contains(lowH, tok) {
					closingCount++
					break
				}
			}
		}
		if len(trimmed) >= 60 {
			prefix := strings.ToLower(trimmed[:60])
			if seenPrefixes[prefix] {
				return fmt.Errorf("duplicate paragraph prefix detected")
			}
			seenPrefixes[prefix] = true
		}
	}
	if h2Count > 5 {
		return fmt.Errorf("too many ## headings (%d > 5); keep exactly 4 concise sections", h2Count)
	}
	if closingCount > 1 {
		return fmt.Errorf("multiple closing headings detected (%d)", closingCount)
	}
	return nil
}

func containsScoreline(text string, home, away int) bool {
	variants := []string{
		fmt.Sprintf("%d-%d", home, away),
		fmt.Sprintf("%d–%d", home, away),
		fmt.Sprintf("%d - %d", home, away),
		fmt.Sprintf("%d-%d", away, home),
		fmt.Sprintf("%d–%d", away, home),
	}
	for _, v := range variants {
		if strings.Contains(text, v) {
			return true
		}
	}
	return false
}

func containsAnyScorerSurname(text string, goals []MatchFactEvent) bool {
	for _, g := range goals {
		parts := strings.Fields(strings.ToLower(strings.TrimSpace(g.Player)))
		if len(parts) == 0 {
			continue
		}
		last := parts[len(parts)-1]
		if len(last) >= 3 && strings.Contains(text, last) {
			return true
		}
	}
	return false
}

// winnerNeverTrailed walks verified goals in chronological order and reports whether
// the eventual winner ever trailed (or returns true for draws with no winner comeback).
func winnerNeverTrailed(f MatchFactSheet) bool {
	if len(f.Goals) == 0 {
		return true
	}
	winner := ""
	switch {
	case f.HomeScore > f.AwayScore:
		winner = f.HomeTeam
	case f.AwayScore > f.HomeScore:
		winner = f.AwayTeam
	default:
		return false
	}
	h, a := 0, 0
	for _, g := range f.Goals {
		if strings.EqualFold(g.Team, f.HomeTeam) {
			h++
		} else if strings.EqualFold(g.Team, f.AwayTeam) {
			a++
		}
		if winner == f.HomeTeam && h < a {
			return false
		}
		if winner == f.AwayTeam && a < h {
			return false
		}
	}
	return true
}
