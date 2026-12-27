package espn

import (
	"strconv"
	"strings"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func extractRosters(summary *rawEspnSummaryDoc) ([]domain.RawRosterEntry, map[string]string) {
	var rosters []domain.RawRosterEntry
	athleteNames := map[string]string{}
	for _, r := range summary.Rosters {
		side := "home"
		if strings.EqualFold(r.HomeAway, "away") {
			side = "away"
		}
		for _, p := range r.Roster {
			if p.Athlete.ID != "" && p.Athlete.DisplayName != "" {
				athleteNames[p.Athlete.ID] = p.Athlete.DisplayName
			}
			place, _ := strconv.Atoi(strings.TrimSpace(p.FormationPlace))
			entry := domain.RawRosterEntry{
				ID: p.Athlete.ID, Name: p.Athlete.DisplayName, Jersey: p.Jersey,
				Position: p.Position.Abbreviation, FormationPlace: place, Side: side, Starter: p.Starter,
			}
			applyRosterStats(&entry, p.Stats)
			rosters = append(rosters, entry)
		}
	}
	return rosters, athleteNames
}

func mergePlays(
	summary *rawEspnSummaryDoc,
	corePlays []rawCorePlayItem,
	homeTeam, awayTeam domain.TacticsTeamMeta,
	athleteNames map[string]string,
) []domain.RawPlayItem {
	out := make([]domain.RawPlayItem, 0, len(corePlays)+len(summary.Commentary))
	seen := map[string]bool{}
	for idx, cp := range corePlays {
		item := convertRawPlay(cp, idx+1, homeTeam, awayTeam, athleteNames, true)
		if item.ID != "" {
			seen[item.ID] = true
		}
		out = append(out, item)
	}
	for idx, cm := range summary.Commentary {
		if cm.Play == nil {
			continue
		}
		if cm.Play.ID != "" && seen[cm.Play.ID] {
			continue
		}
		cp := *cm.Play
		if cp.Text == "" {
			cp.Text = cm.Text
		}
		if cp.Clock.DisplayValue == "" {
			cp.Clock.DisplayValue = cm.Time.DisplayValue
		}
		seq := cm.Sequence
		if seq <= 0 {
			seq = len(corePlays) + idx + 1
		}
		out = append(out, convertRawPlay(cp, seq, homeTeam, awayTeam, athleteNames, false))
	}
	return out
}

func convertRawPlay(
	cp rawCorePlayItem,
	fallbackSeq int,
	homeTeam, awayTeam domain.TacticsTeamMeta,
	athleteNames map[string]string,
	fromCore bool,
) domain.RawPlayItem {
	seq, err := strconv.Atoi(strings.TrimSpace(cp.SequenceNumber))
	if err != nil || seq <= 0 {
		seq = fallbackSeq
	}
	teamID := nonEmptyStr(cp.Team.ID, extractRefID(cp.Team.Ref))
	side := resolvePlaySide(teamID, cp.Team.DisplayName, homeTeam, awayTeam)
	pID, pName, aID, aName := pickPlayParticipants(cp, athleteNames)
	rawX, rawY := cp.FieldPosX, cp.FieldPosY
	if (rawX == nil || rawY == nil) && cp.Coordinate != nil {
		rawX, rawY = cp.Coordinate.X, cp.Coordinate.Y
	}
	x, okX := domain.NormalizeEspnCoord(rawX)
	y, okY := domain.NormalizeEspnCoord(rawY)
	tx, okTX := domain.NormalizeEspnCoord(cp.FieldPos2X)
	ty, okTY := domain.NormalizeEspnCoord(cp.FieldPos2Y)
	var goalY *float64
	if gy, okGY := domain.NormalizeEspnCoord(cp.GoalPosY); okGY {
		goalY = &gy
	}
	period := cp.Period.Number
	if period <= 0 {
		period = 1
	}
	return domain.RawPlayItem{
		ID: cp.ID, Sequence: seq, Period: period, Clock: cp.Clock.DisplayValue,
		Minute: parseClockMinute(cp.Clock.DisplayValue), Side: side, TeamID: teamID,
		TypeCode: nonEmptyStr(cp.Type.Type, cp.Type.ID), TypeText: cp.Type.Text,
		Text: cp.Text, ContactType: cp.ContactType, PlayerID: pID, PlayerName: pName,
		AssistID: aID, AssistName: aName, HasCoords: okX && okY, X: x, Y: y,
		HasTarget: okTX && okTY, TargetX: tx, TargetY: ty, GoalY: goalY,
		ScoringPlay: cp.ScoringPlay, FromCoreFeed: fromCore,
	}
}

func resolvePlaySide(teamID, teamName string, homeTeam, awayTeam domain.TacticsTeamMeta) string {
	if teamID != "" {
		if teamID == awayTeam.ID {
			return "away"
		}
		if teamID == homeTeam.ID {
			return "home"
		}
	}
	if teamName != "" && awayTeam.Name != "" && strings.EqualFold(teamName, awayTeam.Name) {
		return "away"
	}
	if teamName != "" && homeTeam.Name != "" && strings.EqualFold(teamName, homeTeam.Name) {
		return "home"
	}
	return ""
}

func resolveHeaderStatus(meta *domain.Match, summary *rawEspnSummaryDoc) string {
	if len(summary.Header.Competitions) > 0 {
		state := strings.ToLower(summary.Header.Competitions[0].Status.Type.State)
		switch state {
		case "post":
			return "FINISHED"
		case "in":
			return "IN_PLAY"
		case "pre":
			return "SCHEDULED"
		}
	}
	if meta != nil && meta.Status != "" {
		return meta.Status
	}
	return "FINISHED"
}

func extractRefID(ref string) string {
	if ref == "" {
		return ""
	}
	trimmed := strings.SplitN(ref, "?", 2)[0]
	parts := strings.Split(strings.TrimRight(trimmed, "/"), "/")
	if len(parts) == 0 {
		return ""
	}
	return parts[len(parts)-1]
}

func parseClockMinute(clock string) int {
	digits := ""
	for _, r := range clock {
		if r >= '0' && r <= '9' {
			digits += string(r)
		} else {
			break
		}
	}
	v, _ := strconv.Atoi(digits)
	return v
}

func parseStatFloat(disp string) *float64 {
	cleaned := strings.TrimSpace(strings.TrimSuffix(disp, "%"))
	if cleaned == "" {
		return nil
	}
	v, err := strconv.ParseFloat(cleaned, 64)
	if err != nil {
		return nil
	}
	return &v
}

func normalizeHexColor(c, fallback string) string {
	c = strings.TrimSpace(c)
	if c == "" {
		return fallback
	}
	if !strings.HasPrefix(c, "#") {
		return "#" + c
	}
	return c
}

func nonEmptyStr(a, b string) string {
	if strings.TrimSpace(a) != "" {
		return strings.TrimSpace(a)
	}
	return strings.TrimSpace(b)
}
