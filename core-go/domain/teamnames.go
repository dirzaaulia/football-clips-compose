package domain

import (
	"regexp"
	"strconv"
	"strings"
	"sync"
	"unicode"
	"unicode/utf8"
)

var textFolder = strings.NewReplacer(
	"ø", "o", "æ", "ae", "å", "a",
	"é", "e", "è", "e", "ê", "e", "ë", "e", "ě", "e",
	"á", "a", "à", "a", "ã", "a", "â", "a", "ä", "a",
	"í", "i", "ì", "i", "î", "i", "ï", "i", "ı", "i",
	"ó", "o", "ò", "o", "õ", "o", "ô", "o", "ö", "o",
	"ú", "u", "ù", "u", "û", "u", "ü", "u", "ů", "u",
	"ñ", "n", "ń", "n", "ç", "c", "ć", "c", "č", "c",
	"ş", "s", "š", "s", "ś", "s", "ß", "ss",
	"ğ", "g", "ł", "l", "ž", "z", "ź", "z", "ż", "z",
	"ř", "r", "đ", "d",
)

// translitFolder collapses common transliteration variants (Olympiacos/Olympiakos, Phoenix/Fenix).
var translitFolder = strings.NewReplacer("ph", "f", "k", "c", "y", "i", "ck", "c")

var (
	aliasMu       sync.RWMutex
	registeredAka = map[string][]string{}
)

// NormalizeTeamText lower-cases and folds diacritics so titles and team names compare consistently.
func NormalizeTeamText(s string) string {
	return textFolder.Replace(strings.ToLower(strings.ReplaceAll(s, "•", ". ")))
}

// RegisterTeamAliases adds aliases (for example supported_clubs.short_name) for a team at runtime.
func RegisterTeamAliases(team string, aliases ...string) {
	key := NormalizeTeamText(team)
	aliasMu.Lock()
	defer aliasMu.Unlock()
	for _, a := range aliases {
		if n := NormalizeTeamText(strings.TrimSpace(a)); n != "" && n != key {
			registeredAka[key] = append(registeredAka[key], n)
		}
	}
}

// aliasesFor returns the curated aliases, which are exclusive, and the runtime ones, which only add.
func aliasesFor(teamNorm string) (curated, added []string) {
	aliasMu.RLock()
	defer aliasMu.RUnlock()
	return append([]string(nil), teamAliasData[teamNorm]...), append([]string(nil), registeredAka[teamNorm]...)
}

// genericTeamWords are shared by many clubs, so on their own they identify none.
var genericTeamWords = map[string]bool{
	"real": true, "united": true, "city": true, "club": true, "sporting": true, "athletic": true,
	"atletico": true, "deportivo": true, "racing": true, "town": true, "rovers": true, "wanderers": true,
}

// TeamMatchesTitle reports whether a video title refers to the team: full name, alias, or a distinctive
// token, also after transliteration folding (so "Olympiakos" matches "Olympiacos").
func TeamMatchesTitle(title, team string) bool {
	t, tm := NormalizeTeamText(title), NormalizeTeamText(team)
	return teamMatchesNorm(t, tm, tm, false) || teamMatchesNorm(translitFolder.Replace(t), translitFolder.Replace(tm), tm, true)
}

// teamMatchesNorm compares a title with a team; aliasKey is the unfolded team key used for alias lookup so a
// folded key never silently falls back to the generic token rule.
func teamMatchesNorm(title, team, aliasKey string, fold bool) bool {
	if team == "" {
		return false
	}
	if strings.Contains(title, team) {
		return true
	}
	curated, added := aliasesFor(aliasKey)
	if containsAlias(title, append(curated, added...), fold) {
		return true
	}
	if len(curated) > 0 {
		return false
	}
	return containsDistinctiveWord(title, team)
}

func hasArabicScript(s string) bool {
	for _, r := range s {
		if unicode.Is(unicode.Arabic, r) {
			return true
		}
	}
	return false
}

func containsAlias(title string, aliases []string, fold bool) bool {
	for _, a := range aliases {
		if fold {
			a = translitFolder.Replace(a)
		}
		if hasArabicScript(a) && utf8.RuneCountInString(a) >= 3 && strings.Contains(title, a) {
			return true
		}
		if ContainsWordToken(title, a) {
			return true
		}
	}
	return false
}

func containsDistinctiveWord(title, team string) bool {
	for _, w := range strings.FieldsFunc(team, func(r rune) bool { return r == ' ' || r == '-' || r == '/' || r == '.' }) {
		w = strings.TrimFunc(w, func(r rune) bool { return !unicode.IsLetter(r) && !unicode.IsNumber(r) })
		if genericTeamWords[w] {
			continue
		}
		if (len(w) >= 5 && strings.Contains(title, w)) || (len(w) >= 3 && len(w) < 5 && ContainsWordToken(title, w)) {
			return true
		}
	}
	return false
}

// ContainsWordToken reports whether token appears in text delimited by non-letters.
func ContainsWordToken(text, token string) bool {
	for idx := 0; idx < len(text); {
		pos := strings.Index(text[idx:], token)
		if pos < 0 {
			return false
		}
		start, end := idx+pos, idx+pos+len(token)
		leftR, _ := utf8.DecodeLastRuneInString(text[:start])
		rightR, _ := utf8.DecodeRuneInString(text[end:])
		leftOk := start == 0 || !unicode.IsLetter(leftR)
		rightOk := end == len(text) || !unicode.IsLetter(rightR)
		if leftOk && rightOk {
			return true
		}
		idx = start + 1
	}
	return false
}

var otherSportTerms = []string{
	"nba", "wnba", "nfl", "nhl", "mlb", "basketball", "baseball", "hockey", "rugby", "cricket", "tennis",
	"ufc", "wwe", "formula 1", "motogp", "volleyball", "handball", "super bowl", "touchdown", "quarterback",
	"futsal", "esports", "e-sports", "fifa25", "fc25", "fc26", "eafc",
}

var wrongMatchTerms = []string{
	"women", "womens", "wsl", "femenino", "femenina", "feminin", "féminin", "frauen", "femminile", "ladies",
	"u23", "u21", "u20", "u19", "u18", "u17", "youth", "academy", "pl2", "reserves", "b team",
	"full match", "full replay", "watchalong", "press conference", "pre match", "match preview",
	"throwback", "on this day", "classic match", "retro", "#shorts",
}

// IsNonFootballTitle flags titles about other sports, women's/youth/reserves teams, throwbacks,
// full-match replays, previews, or watchalongs so they cannot leak into senior men's highlights.
func IsNonFootballTitle(title string) bool {
	low := strings.ToLower(title)
	if strings.Contains(low, "#shorts") || strings.Contains(low, "pre-match") {
		return true
	}
	t := NormalizeTeamText(title)
	for _, term := range otherSportTerms {
		if ContainsWordToken(t, term) {
			return true
		}
	}
	for _, term := range wrongMatchTerms {
		if strings.Contains(term, " ") {
			if strings.Contains(t, term) {
				return true
			}
			continue
		}
		if ContainsWordToken(t, term) {
			return true
		}
	}
	return false
}

var titleScoreRx = regexp.MustCompile(`\b(\d{1,2})\s*[-:x–]\s*(\d{1,2})\b(?:[^.]|$)`)

// TitleScoreConflicts reports whether a title states a scoreline that contradicts the match result in
// both orientations. Titles without a scoreline never conflict.
func TitleScoreConflicts(title string, home, away *int) bool {
	if home == nil || away == nil {
		return false
	}
	found := titleScoreRx.FindAllStringSubmatch(stripDates(title), -1)
	if len(found) == 0 {
		return false
	}
	h, a := strconv.Itoa(*home), strconv.Itoa(*away)
	for _, m := range found {
		if (m[1] == h && m[2] == a) || (m[1] == a && m[2] == h) {
			return false
		}
	}
	return true
}
