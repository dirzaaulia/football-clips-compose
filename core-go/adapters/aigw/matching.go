package aigw

import (
	"strings"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func normalizeText(s string) string {
	s = strings.ToLower(s)
	replacer := strings.NewReplacer(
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
	return replacer.Replace(s)
}

func matchesTeam(title, team string) bool {
	return domain.TeamMatchesTitle(title, team)
}
