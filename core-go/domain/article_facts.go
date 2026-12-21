package domain

import (
	"fmt"
	"strings"
)

// MatchFactEvent represents a verified match incident extracted from ESPN data.
type MatchFactEvent struct {
	Minute string
	Team   string
	Player string
	Detail string
}

// MatchFactSheet holds verified ESPN match facts passed into the match report generator.
type MatchFactSheet struct {
	CompetitionName string
	MatchDate       string
	HomeTeam        string
	AwayTeam        string
	HomeScore       int
	AwayScore       int
	Goals           []MatchFactEvent
	Cards           []MatchFactEvent
	Stats           []TeamStatRow
}

// BuildMatchFactSheet derives a grounded fact sheet strictly from real ESPN MatchTactics data.
func BuildMatchFactSheet(m Match, t MatchTactics) MatchFactSheet {
	homeScore := t.HomeTeam.Score
	awayScore := t.AwayTeam.Score
	if m.HomeScore != nil {
		homeScore = *m.HomeScore
	}
	if m.AwayScore != nil {
		awayScore = *m.AwayScore
	}
	sheet := MatchFactSheet{
		CompetitionName: m.CompetitionName,
		MatchDate:       m.UTCDate.UTC().Format("2006-01-02"),
		HomeTeam:        m.HomeTeamName,
		AwayTeam:        m.AwayTeamName,
		HomeScore:       homeScore,
		AwayScore:       awayScore,
	}
	for _, ev := range t.KeyEvents {
		team := sheet.HomeTeam
		if ev.Side == "away" {
			team = sheet.AwayTeam
		}
		lowerType := strings.ToLower(ev.Type + " " + ev.TypeText)
		clock := strings.TrimSpace(ev.Clock)
		if clock == "" && ev.Minute > 0 {
			clock = fmt.Sprintf("%d'", ev.Minute)
		}
		if strings.Contains(lowerType, "goal") && !strings.Contains(lowerType, "kick") {
			detail := ev.TypeText
			if ev.Assist != nil && strings.TrimSpace(*ev.Assist) != "" {
				detail = fmt.Sprintf("%s (assist: %s)", detail, strings.TrimSpace(*ev.Assist))
			}
			sheet.Goals = append(sheet.Goals, MatchFactEvent{
				Minute: clock,
				Team:   team,
				Player: strings.TrimSpace(ev.Player),
				Detail: strings.TrimSpace(detail),
			})
		} else if strings.Contains(lowerType, "red") || strings.Contains(lowerType, "yellow") {
			sheet.Cards = append(sheet.Cards, MatchFactEvent{
				Minute: clock,
				Team:   team,
				Player: strings.TrimSpace(ev.Player),
				Detail: strings.TrimSpace(ev.TypeText),
			})
		}
	}
	for _, st := range t.TeamStats {
		if strings.TrimSpace(st.HomeValue) != "" || strings.TrimSpace(st.AwayValue) != "" {
			sheet.Stats = append(sheet.Stats, st)
		}
	}
	return sheet
}

// IsGrounded reports whether the fact sheet has enough real match data to write safely.
func (f MatchFactSheet) IsGrounded() bool {
	if len(f.Stats) == 0 && len(f.Goals) == 0 && len(f.Cards) == 0 {
		return false
	}
	if f.HomeScore+f.AwayScore > 0 && len(f.Goals) == 0 {
		return false
	}
	return true
}

// FormatForPrompt formats verified facts into a strict plain-text block for the writer prompt.
func (f MatchFactSheet) FormatForPrompt() string {
	var b strings.Builder
	fmt.Fprintf(&b, "Competition: %s\n", f.CompetitionName)
	fmt.Fprintf(&b, "Date: %s\n", f.MatchDate)
	fmt.Fprintf(&b, "Match: %s %d-%d %s\n", f.HomeTeam, f.HomeScore, f.AwayScore, f.AwayTeam)
	if len(f.Goals) > 0 {
		b.WriteString("\nVerified Goals:\n")
		for _, g := range f.Goals {
			fmt.Fprintf(&b, "- %s %s (%s) — %s\n", g.Minute, g.Player, g.Team, g.Detail)
		}
	} else {
		b.WriteString("\nVerified Goals: None (0-0 draw)\n")
	}
	if len(f.Cards) > 0 {
		b.WriteString("\nVerified Cards:\n")
		for _, c := range f.Cards {
			if len(c.Player) > 0 {
				fmt.Fprintf(&b, "- %s %s (%s) — %s\n", c.Minute, c.Player, c.Team, c.Detail)
			}
		}
	}
	if len(f.Stats) > 0 {
		b.WriteString("\nVerified Match Stats:\n")
		for _, s := range f.Stats {
			fmt.Fprintf(&b, "- %s: %s %s | %s %s\n", s.Label, f.HomeTeam, s.HomeValue, f.AwayTeam, s.AwayValue)
		}
	}
	return b.String()
}
