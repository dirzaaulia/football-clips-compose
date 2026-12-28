package domain

import (
	"fmt"
	"sort"
	"strings"
)

// MatchSubEvent captures a verified substitution entry from ESPN key events.
type MatchSubEvent struct {
	Minute string
	Team   string
	Text   string
}

// MatchNarrativeContext carries non-boxscore context extracted from ESPN summary.
type MatchNarrativeContext struct {
	Venue          string
	Substitutions  []MatchSubEvent
	NotableMoments []string
	HomeForm       []string
	AwayForm       []string
	Standings      []string
}

// EnrichFactSheetWithContext attaches narrative ESPN context, super-sub links, and key players.
func (f *MatchFactSheet) EnrichWithContext(ctx MatchNarrativeContext) {
	f.Venue = strings.TrimSpace(ctx.Venue)
	f.Standings = ctx.Standings
	f.HomeForm = ctx.HomeForm
	f.AwayForm = ctx.AwayForm
	f.NotableMoments = limitStrings(ctx.NotableMoments, 10)
	f.SuperSubNotes = detectSuperSubs(ctx.Substitutions, f.Goals)
	f.KeyPlayers = rankKeyPlayers(f.Goals, f.Cards, f.SuperSubNotes, ctx.NotableMoments)
}

func detectSuperSubs(subs []MatchSubEvent, goals []MatchFactEvent) []string {
	var notes []string
	seen := map[string]bool{}
	for _, g := range goals {
		player := strings.TrimSpace(g.Player)
		if player == "" || strings.EqualFold(player, "Unknown Player") {
			continue
		}
		lp := strings.ToLower(player)
		for _, sub := range subs {
			lt := strings.ToLower(sub.Text)
			// Match ESPN phrasing "Substitution, Team. <PlayerIn> replaces <PlayerOut>."
			inIdx := strings.Index(lt, lp)
			repIdx := strings.Index(lt, "replaces")
			if inIdx >= 0 && repIdx > inIdx {
				note := fmt.Sprintf("%s came on at %s and scored at %s (%s)", player, sub.Minute, g.Minute, g.Team)
				if !seen[note] {
					seen[note] = true
					notes = append(notes, note)
				}
			}
		}
	}
	return notes
}

type playerScoreEntry struct {
	name  string
	score int
}

func rankKeyPlayers(
	goals []MatchFactEvent,
	cards []MatchFactEvent,
	superSubs []string,
	commentary []string,
) []string {
	_ = commentary
	scores := map[string]*playerScoreEntry{}
	addPlayerPoints(scores, goals, cards, superSubs)
	return topScoredPlayerNames(scores, 5)
}

func addPlayerPoints(
	scores map[string]*playerScoreEntry,
	goals []MatchFactEvent,
	cards []MatchFactEvent,
	superSubs []string,
) {
	add := func(name string, pts int) {
		clean := strings.TrimSpace(name)
		if len(clean) < 3 || strings.EqualFold(clean, "Unknown Player") {
			return
		}
		if scores[clean] == nil {
			scores[clean] = &playerScoreEntry{name: clean}
		}
		scores[clean].score += pts
	}
	for _, g := range goals {
		if !strings.Contains(strings.ToLower(g.Detail), "own goal") {
			add(g.Player, 4)
		}
		if assist := extractAssistFromDetail(g.Detail); assist != "" {
			add(assist, 2)
		}
	}
	for _, c := range cards {
		if strings.Contains(strings.ToLower(c.Detail), "red") {
			add(c.Player, 2)
		}
	}
	for _, ss := range superSubs {
		if idx := strings.Index(ss, " came on at "); idx > 0 {
			add(ss[:idx], 2)
		}
	}
}

func topScoredPlayerNames(scores map[string]*playerScoreEntry, maxCount int) []string {
	list := make([]playerScoreEntry, 0, len(scores))
	for _, e := range scores {
		list = append(list, *e)
	}
	sort.Slice(list, func(i, j int) bool {
		if list[i].score != list[j].score {
			return list[i].score > list[j].score
		}
		return list[i].name < list[j].name
	})
	limit := min(maxCount, len(list))
	out := make([]string, 0, limit)
	for i := 0; i < limit; i++ {
		out = append(out, list[i].name)
	}
	return out
}

func extractAssistFromDetail(detail string) string {
	idx := strings.Index(strings.ToLower(detail), "(assist:")
	if idx < 0 {
		return ""
	}
	rest := detail[idx+len("(assist:"):]
	end := strings.Index(rest, ")")
	if end >= 0 {
		rest = rest[:end]
	}
	return strings.TrimSpace(rest)
}

func limitStrings(items []string, maxLen int) []string {
	out := make([]string, 0, min(len(items), maxLen))
	for _, item := range items {
		clean := strings.TrimSpace(item)
		if clean == "" {
			continue
		}
		out = append(out, clean)
		if len(out) >= maxLen {
			break
		}
	}
	return out
}

func writeNarrativeSections(b *strings.Builder, f MatchFactSheet) {
	if f.Venue != "" {
		fmt.Fprintf(b, "Venue: %s\n", f.Venue)
	}
	if len(f.Standings) > 0 {
		b.WriteString("\nTable Context:\n")
		for _, s := range f.Standings {
			fmt.Fprintf(b, "- %s\n", s)
		}
	}
	if len(f.HomeForm) > 0 || len(f.AwayForm) > 0 {
		b.WriteString("\nRecent Form (last 5):\n")
		if len(f.HomeForm) > 0 {
			fmt.Fprintf(b, "- %s: %s\n", f.HomeTeam, strings.Join(f.HomeForm, "; "))
		}
		if len(f.AwayForm) > 0 {
			fmt.Fprintf(b, "- %s: %s\n", f.AwayTeam, strings.Join(f.AwayForm, "; "))
		}
	}
	if len(f.SuperSubNotes) > 0 {
		b.WriteString("\nImpact From the Bench:\n")
		for _, n := range f.SuperSubNotes {
			fmt.Fprintf(b, "- %s\n", n)
		}
	}
	if len(f.KeyPlayers) > 0 {
		fmt.Fprintf(b, "\nKey Players Involved: %s\n", strings.Join(f.KeyPlayers, ", "))
	}
	if len(f.NotableMoments) > 0 {
		b.WriteString("\nKey Match Commentary Moments:\n")
		for _, m := range f.NotableMoments {
			fmt.Fprintf(b, "- %s\n", m)
		}
	}
}
