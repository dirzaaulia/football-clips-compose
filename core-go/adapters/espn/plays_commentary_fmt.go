package espn

import (
	"fmt"
	"regexp"
	"strings"
)

var (
	espnSaveRe = regexp.MustCompile(`(?i)attempt saved\.\s+([^.(]+)\(([^)]+)\).*?saved.*?by\s+([^.(]+)\(([^)]+)\)`)
	espnGoalRe = regexp.MustCompile(`(?i)goal!\s+.*?\.?\s*([^.(]+)\(([^)]+)\)\s+.*?(?:assisted by\s+([^.]+))?`)
	espnOwnRe  = regexp.MustCompile(`(?i)own goal by\s+([^,]+),\s*([^.]+)`)
	espnPostRe = regexp.MustCompile(`(?i)([^.(]+)\(([^)]+)\).*?(?:hits the|off the)\s+(post|crossbar|woodwork|bar)`)
	espnRedRe  = regexp.MustCompile(`(?i)red card\s+([^.(]+)\(([^)]+)\)`)
	espnPenRe  = regexp.MustCompile(`(?i)penalty\s+(awarded|scored|saved|missed).*?(?:to|by)\s+([^.(]+)\(([^)]+)\)`)
)

// formatStructuredMoment converts raw ESPN commentary prose into a neutral,
// team-tagged fact line so the writer never swaps teams or copies ESPN phrasing.
func formatStructuredMoment(clock, rawText string) string {
	txt := strings.TrimSpace(rawText)
	low := strings.ToLower(txt)
	prefix := ""
	if clock != "" {
		prefix = fmt.Sprintf("[%s] ", clock)
	}
	if m := espnOwnRe.FindStringSubmatch(txt); len(m) >= 3 {
		return fmt.Sprintf("%sOwn goal by %s (%s)", prefix, cleanName(m[1]), cleanName(m[2]))
	}
	if strings.Contains(low, "goal!") {
		if m := espnGoalRe.FindStringSubmatch(txt); len(m) >= 3 {
			assist := ""
			if len(m) >= 4 && cleanName(m[3]) != "" {
				assist = fmt.Sprintf(" (assist: %s)", cleanName(m[3]))
			}
			return fmt.Sprintf("%sGoal (%s): %s scored%s", prefix, cleanName(m[2]), cleanName(m[1]), assist)
		}
	}
	if m := espnSaveRe.FindStringSubmatch(txt); len(m) >= 5 {
		return fmt.Sprintf("%sSave (%s GK %s) denied %s (%s)", prefix, cleanName(m[4]), cleanName(m[3]), cleanName(m[1]), cleanName(m[2]))
	}
	if m := espnPostRe.FindStringSubmatch(txt); len(m) >= 4 {
		return fmt.Sprintf("%sWoodwork (%s): %s hit the %s", prefix, cleanName(m[2]), cleanName(m[1]), strings.ToLower(m[3]))
	}
	if m := espnRedRe.FindStringSubmatch(txt); len(m) >= 3 {
		return fmt.Sprintf("%sRed card (%s): %s", prefix, cleanName(m[2]), cleanName(m[1]))
	}
	if m := espnPenRe.FindStringSubmatch(txt); len(m) >= 4 {
		return fmt.Sprintf("%sPenalty %s (%s): %s", prefix, strings.ToLower(m[1]), cleanName(m[3]), cleanName(m[2]))
	}
	if strings.Contains(low, "injury") {
		return fmt.Sprintf("%sMatch stoppage for injury", prefix)
	}
	if strings.Contains(low, "var ") {
		return fmt.Sprintf("%sVAR review incident", prefix)
	}
	return ""
}

func cleanName(s string) string {
	return strings.Trim(strings.TrimSpace(s), "., ")
}
