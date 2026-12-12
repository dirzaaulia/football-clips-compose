package usecases

import (
	"context"
	"fmt"
	"strings"
	"unicode"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// ReportVideoProbe checks video playability and metadata without spending YouTube Data API quota.
type ReportVideoProbe interface {
	FetchOEmbedTitleAndAuthor(ctx context.Context, videoID string) (title, author string, ok bool)
	IsEmbedPagePlayable(ctx context.Context, videoID string) bool
}

var teamAliasTokens = map[string][]string{
	"manchester united":       {"man utd", "man united", "mufc"},
	"manchester city":         {"man city", "mcfc"},
	"tottenham hotspur":       {"tottenham", "spurs"},
	"wolverhampton wanderers": {"wolves", "wolverhampton"},
	"brighton hove albion":    {"brighton"},
	"nottingham forest":       {"nottm forest", "forest"},
	"atletico madrid":         {"atletico", "atleti"},
	"fc barcelona":            {"barcelona", "barca"},
	"inter milan":             {"inter", "internazionale"},
	"ac milan":                {"milan"},
	"paris saint germain":     {"psg", "paris"},
	"bayern munich":           {"bayern", "fcb"},
	"borussia dortmund":       {"dortmund", "bvb"},
	"bayer leverkusen":        {"leverkusen"},
	"rb leipzig":              {"leipzig"},
}

var genericClubStopWords = map[string]struct{}{
	"fc": {}, "cf": {}, "sc": {}, "ac": {}, "as": {}, "cd": {}, "ud": {}, "sd": {},
	"afc": {}, "ssc": {}, "sv": {}, "vfb": {}, "tsg": {}, "rcd": {}, "real": {},
	"club": {}, "de": {}, "la": {}, "el": {}, "al": {}, "st": {}, "united": {}, "city": {},
}

// VerifyHighlightReport runs zero-quota playability and team-title checks to triage false reports.
func VerifyHighlightReport(
	ctx context.Context,
	probe ReportVideoProbe,
	report domain.HighlightReport,
	reporterCount int,
) domain.ReportVerification {
	if reporterCount < 1 {
		reporterCount = 1
	}
	if probe == nil {
		return domain.ReportVerification{
			Status:        "unverified",
			ReporterCount: reporterCount,
			Summary:       "Auto-check unavailable; forwarded for operator review.",
		}
	}
	ytTitle, ytAuthor, oembedOK := probe.FetchOEmbedTitleAndAuthor(ctx, report.ReportedVideoID)
	if !oembedOK {
		return domain.ReportVerification{
			Status:        "broken",
			ReporterCount: reporterCount,
			Summary:       "Video oEmbed metadata unavailable (private, deleted, or embed disabled).",
		}
	}
	if !probe.IsEmbedPagePlayable(ctx, report.ReportedVideoID) {
		return domain.ReportVerification{
			Status:        "broken",
			YouTubeTitle:  ytTitle,
			YouTubeAuthor: ytAuthor,
			ReporterCount: reporterCount,
			Summary:       "YouTube embed player probe detected unplayable or blocked playback.",
		}
	}
	return buildPlayableVerdict(report, ytTitle, ytAuthor, reporterCount)
}

func buildPlayableVerdict(
	report domain.HighlightReport,
	ytTitle, ytAuthor string,
	reporterCount int,
) domain.ReportVerification {
	titleMatched := titleMatchesBothTeams(ytTitle, report.HomeTeamName, report.AwayTeamName)
	if !titleMatched {
		return domain.ReportVerification{
			Status:        "possible_mismatch",
			Playable:      true,
			YouTubeTitle:  ytTitle,
			YouTubeAuthor: ytAuthor,
			ReporterCount: reporterCount,
			Summary:       "Playable video, but YouTube title does not clearly match both teams.",
		}
	}
	if reporterCount < 2 {
		return domain.ReportVerification{
			Status:        "verified_ok",
			AutoClose:     true,
			Playable:      true,
			TitleMatched:  true,
			YouTubeTitle:  ytTitle,
			YouTubeAuthor: ytAuthor,
			ReporterCount: reporterCount,
			Summary:       "Verified playable and YouTube title matches both teams; false report auto-closed.",
		}
	}
	return domain.ReportVerification{
		Status:        "quorum_escalation",
		Playable:      true,
		TitleMatched:  true,
		YouTubeTitle:  ytTitle,
		YouTubeAuthor: ytAuthor,
		ReporterCount: reporterCount,
		Summary:       fmt.Sprintf("Verified playable & title matched, but flagged by %d unique reporters.", reporterCount),
	}
}

func titleMatchesBothTeams(ytTitle, homeName, awayName string) bool {
	normTitle := normalizeMatchText(ytTitle)
	if normTitle == "" || strings.TrimSpace(homeName) == "" || strings.TrimSpace(awayName) == "" {
		return false
	}
	return matchesTeamTokens(normTitle, homeName) && matchesTeamTokens(normTitle, awayName)
}

func matchesTeamTokens(normTitle, teamName string) bool {
	normTeam := normalizeMatchText(teamName)
	if normTeam == "" {
		return false
	}
	if strings.Contains(normTitle, normTeam) {
		return true
	}
	for full, aliases := range teamAliasTokens {
		if strings.Contains(normTeam, full) || full == normTeam {
			for _, alias := range aliases {
				if strings.Contains(normTitle, alias) {
					return true
				}
			}
		}
	}
	return matchesSignificantWords(normTitle, normTeam)
}

func matchesSignificantWords(normTitle, normTeam string) bool {
	words := strings.Fields(normTeam)
	for _, w := range words {
		if len(w) < 4 {
			continue
		}
		if _, isStop := genericClubStopWords[w]; isStop {
			continue
		}
		if strings.Contains(normTitle, w) {
			return true
		}
	}
	return false
}

func normalizeMatchText(raw string) string {
	var b strings.Builder
	lastSpace := true
	for _, r := range strings.ToLower(raw) {
		switch {
		case unicode.IsLetter(r) || unicode.IsDigit(r):
			b.WriteRune(stripSimpleAccent(r))
			lastSpace = false
		case !lastSpace:
			b.WriteByte(' ')
			lastSpace = true
		}
	}
	return strings.TrimSpace(b.String())
}

func stripSimpleAccent(r rune) rune {
	switch r {
	case 'á', 'à', 'â', 'ä', 'ã':
		return 'a'
	case 'é', 'è', 'ê', 'ë':
		return 'e'
	case 'í', 'ì', 'î', 'ï':
		return 'i'
	case 'ó', 'ò', 'ô', 'ö', 'õ':
		return 'o'
	case 'ú', 'ù', 'û', 'ü':
		return 'u'
	case 'ñ':
		return 'n'
	case 'ç':
		return 'c'
	default:
		return r
	}
}
