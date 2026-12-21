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
	if cliché := detectEditorialCliche(a); cliché != "" {
		return fmt.Errorf("article contains banned AI cliché %q", cliché)
	}
	return nil
}

var bannedEditorialCliches = []string{
	"tactical chess",
	"tactical dossier",
	"testament to",
	"delve into",
	"tapestry",
	"in conclusion,",
	"opta",
	"football-data.org",
	"half-space",
	"half space",
	"ppda",
	"rest-defence",
	"rest defence",
	"zone 14",
	"spatial xg",
	"masterclass",
	"boxscore",
}

func detectEditorialCliche(a *EditorialArticle) string {
	combined := strings.ToLower(a.Title + " " + a.Subtitle + " " + a.Excerpt + " " + strings.Join(a.Content, " "))
	for _, phrase := range bannedEditorialCliches {
		if strings.Contains(combined, phrase) {
			return phrase
		}
	}
	return ""
}

// HeroImageForLeague maps a competition name to its static editorial cover illustration.
func HeroImageForLeague(league string) string {
	l := strings.ToLower(strings.TrimSpace(league))
	switch {
	case strings.Contains(l, "premier") || l == "pl":
		return "/editorial/premier-league.svg"
	case strings.Contains(l, "la liga") || strings.Contains(l, "laliga") || l == "pd":
		return "/editorial/la-liga.svg"
	case strings.Contains(l, "serie a") || l == "sa":
		return "/editorial/serie-a.svg"
	case strings.Contains(l, "bundes") || l == "bl1":
		return "/editorial/bundesliga.svg"
	case strings.Contains(l, "champions league") || l == "cl":
		return "/editorial/champions-league.svg"
	default:
		return "/editorial/match-report.svg"
	}
}

// BuildEditorialSlug creates a deterministic URL-safe slug for a match report.
func BuildEditorialSlug(match Match) string {
	home := slugifyToken(match.HomeTeamName)
	away := slugifyToken(match.AwayTeamName)
	dateStr := match.UTCDate.UTC().Format("2006-01-02")
	return fmt.Sprintf("match-report-%s-vs-%s-%s", home, away, dateStr)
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
