package espn

import (
	"fmt"
	"strconv"
	"strings"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type rawSummaryGameInfo struct {
	Venue struct {
		FullName string `json:"fullName"`
	} `json:"venue"`
}

type rawLastFiveTeam struct {
	Team struct {
		ID          string `json:"id"`
		DisplayName string `json:"displayName"`
	} `json:"team"`
	Events []struct {
		GameResult string `json:"gameResult"`
		Score      string `json:"score"`
		Opponent   struct {
			DisplayName string `json:"displayName"`
		} `json:"opponent"`
	} `json:"events"`
}

type rawSummaryStandings struct {
	Groups []struct {
		Standings struct {
			Entries []struct {
				Team  string `json:"team"`
				Stats []struct {
					Name         string `json:"name"`
					DisplayValue string `json:"displayValue"`
				} `json:"stats"`
			} `json:"entries"`
		} `json:"standings"`
	} `json:"groups"`
}

func extractMatchNarrativeContext(
	summary *rawEspnSummaryDoc,
	homeTeam, awayTeam domain.TacticsTeamMeta,
) domain.MatchNarrativeContext {
	ctx := domain.MatchNarrativeContext{
		Venue: strings.TrimSpace(summary.GameInfo.Venue.FullName),
	}
	ctx.Substitutions = extractSubstitutions(summary.KeyEvents, homeTeam, awayTeam)
	ctx.NotableMoments = extractNotableCommentary(summary.Commentary)
	ctx.HomeForm, ctx.AwayForm = extractRecentForms(summary.LastFiveGames, homeTeam, awayTeam)
	ctx.Standings = extractStandingsContext(summary.Standings, homeTeam.Name, awayTeam.Name)
	return ctx
}

func extractSubstitutions(
	keyEvents []rawCorePlayItem,
	homeTeam, awayTeam domain.TacticsTeamMeta,
) []domain.MatchSubEvent {
	var out []domain.MatchSubEvent
	for _, ke := range keyEvents {
		if !strings.Contains(strings.ToLower(ke.Type.Text), "substitution") {
			continue
		}
		text := strings.TrimSpace(ke.Text)
		if text == "" {
			continue
		}
		team := homeTeam.Name
		if ke.Team.ID != "" && ke.Team.ID == awayTeam.ID {
			team = awayTeam.Name
		} else if strings.Contains(strings.ToLower(text), strings.ToLower(awayTeam.Name)) &&
			!strings.Contains(strings.ToLower(text), strings.ToLower(homeTeam.Name)) {
			team = awayTeam.Name
		}
		out = append(out, domain.MatchSubEvent{
			Minute: strings.TrimSpace(ke.Clock.DisplayValue),
			Team:   team,
			Text:   text,
		})
	}
	return out
}

func extractNotableCommentary(items []rawSummaryCommentary) []string {
	keywords := []string{
		"goal!", "saved", "crossbar", "woodwork", "hits the post",
		"off the post", "fast break", "penalty", "var ", "red card",
		"injury", "own goal", "sent off",
	}
	var out []string
	seen := map[string]bool{}
	for _, c := range items {
		txt := strings.TrimSpace(c.Text)
		if txt == "" {
			continue
		}
		low := strings.ToLower(txt)
		matched := false
		for _, kw := range keywords {
			if strings.Contains(low, kw) {
				matched = true
				break
			}
		}
		if !matched || seen[txt] {
			continue
		}
		seen[txt] = true
		clock := strings.TrimSpace(c.Time.DisplayValue)
		if clock != "" {
			out = append(out, fmt.Sprintf("[%s] %s", clock, txt))
		} else {
			out = append(out, txt)
		}
	}
	return out
}

func extractRecentForms(
	items []rawLastFiveTeam,
	homeTeam, awayTeam domain.TacticsTeamMeta,
) ([]string, []string) {
	var homeForm, awayForm []string
	for _, item := range items {
		var results []string
		for _, ev := range item.Events {
			res := strings.TrimSpace(ev.GameResult)
			score := strings.TrimSpace(ev.Score)
			opp := strings.TrimSpace(ev.Opponent.DisplayName)
			if res == "" {
				continue
			}
			if opp != "" && score != "" {
				results = append(results, fmt.Sprintf("%s %s vs %s", res, score, opp))
			} else if score != "" {
				results = append(results, fmt.Sprintf("%s %s", res, score))
			} else {
				results = append(results, res)
			}
		}
		if item.Team.ID == awayTeam.ID || strings.EqualFold(item.Team.DisplayName, awayTeam.Name) {
			awayForm = results
		} else if item.Team.ID == homeTeam.ID || strings.EqualFold(item.Team.DisplayName, homeTeam.Name) {
			homeForm = results
		}
	}
	return homeForm, awayForm
}

func extractStandingsContext(raw rawSummaryStandings, homeName, awayName string) []string {
	var out []string
	for _, g := range raw.Groups {
		for _, e := range g.Standings.Entries {
			name := strings.TrimSpace(e.Team)
			if !strings.EqualFold(name, homeName) && !strings.EqualFold(name, awayName) {
				continue
			}
			rank, pts := "", ""
			for _, st := range e.Stats {
				switch strings.ToLower(st.Name) {
				case "rank":
					rank = strings.TrimSpace(st.DisplayValue)
				case "points":
					pts = strings.TrimSpace(st.DisplayValue)
				}
			}
			if rank != "" && pts != "" {
				out = append(out, fmt.Sprintf("%s: position %s (%s pts)", name, rank, pts))
			}
		}
	}
	return out
}

func playDedupSig(minute int, typeText, player string) string {
	return strconv.Itoa(minute) + "|" + strings.ToLower(strings.TrimSpace(typeText)) + "|" + strings.ToLower(strings.TrimSpace(player))
}

func appendMissingKeyEvents(
	plays []domain.RawPlayItem,
	keyEvents []rawCorePlayItem,
	homeTeam, awayTeam domain.TacticsTeamMeta,
	athleteNames map[string]string,
) []domain.RawPlayItem {
	if len(keyEvents) == 0 {
		return plays
	}
	seenID := make(map[string]bool, len(plays))
	seenSig := make(map[string]bool, len(plays))
	for _, p := range plays {
		if p.ID != "" {
			seenID[p.ID] = true
		}
		seenSig[playDedupSig(p.Minute, p.TypeText, p.PlayerName)] = true
	}
	for idx, ke := range keyEvents {
		if ke.ID != "" && seenID[ke.ID] {
			continue
		}
		item := convertRawPlay(ke, len(plays)+idx+1, homeTeam, awayTeam, athleteNames, false)
		sig := playDedupSig(item.Minute, item.TypeText, item.PlayerName)
		if seenSig[sig] {
			continue
		}
		if item.ID != "" {
			seenID[item.ID] = true
		}
		seenSig[sig] = true
		plays = append(plays, item)
	}
	return plays
}
