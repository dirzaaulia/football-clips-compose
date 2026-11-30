package domain

import (
	"fmt"
	"strings"
	"time"
)

// EditorialArticle represents a long-form tactical football dossier stored in PostgreSQL 16.
type EditorialArticle struct {
	Slug                 string
	Title                string
	Subtitle             string
	AuthorName           string
	AuthorRole           string
	AuthorAvatar         string
	AuthorBio            string
	PublishedAt          time.Time
	UpdatedAt            time.Time
	ReadTime             string
	Category             string
	Tags                 []string
	Excerpt              string
	HeroImage            string
	Content              []string
	KeyTacticalTakeaways []string
	RelatedLeague        string
	Status               string
	Source               string
	WordCount            int
}

// CountWords counts total whitespace-delimited words across all article paragraphs.
func CountWords(paragraphs []string) int {
	total := 0
	for _, p := range paragraphs {
		fields := strings.Fields(strings.TrimSpace(p))
		total += len(fields)
	}
	return total
}

// Validate enforces editorial metadata completeness and the minimum word-count quality gate.
func (a *EditorialArticle) Validate(minWords int) error {
	if strings.TrimSpace(a.Slug) == "" {
		return fmt.Errorf("article slug is required")
	}
	if strings.TrimSpace(a.Title) == "" || strings.TrimSpace(a.Subtitle) == "" {
		return fmt.Errorf("article title and subtitle are required")
	}
	if strings.TrimSpace(a.Excerpt) == "" || strings.TrimSpace(a.Category) == "" {
		return fmt.Errorf("article excerpt and category are required")
	}
	if strings.TrimSpace(a.RelatedLeague) == "" {
		return fmt.Errorf("article related_league is required")
	}
	if len(a.KeyTacticalTakeaways) < 3 {
		return fmt.Errorf("at least 3 key tactical takeaways are required, got %d", len(a.KeyTacticalTakeaways))
	}

	wc := CountWords(a.Content)
	a.WordCount = wc
	if wc < minWords {
		return fmt.Errorf("article word count %d is below minimum quality gate %d", wc, minWords)
	}
	return nil
}

// BuildEditorialSlug creates a deterministic URL-safe slug for a match tactical dossier.
func BuildEditorialSlug(match Match) string {
	home := slugifyToken(match.HomeTeamName)
	away := slugifyToken(match.AwayTeamName)
	dateStr := match.UTCDate.UTC().Format("2006-01-02")
	return fmt.Sprintf("tactical-dossier-%s-vs-%s-%s", home, away, dateStr)
}

func slugifyToken(raw string) string {
	lower := strings.ToLower(strings.TrimSpace(raw))
	var b strings.Builder
	lastDash := false
	for _, r := range lower {
		if (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9') {
			b.WriteRune(r)
			lastDash = false
		} else if !lastDash {
			b.WriteByte('-')
			lastDash = true
		}
	}
	return strings.Trim(b.String(), "-")
}
