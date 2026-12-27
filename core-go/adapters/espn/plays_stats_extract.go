package espn

import (
	"strconv"
	"strings"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func extractVenueAndOfficials(summary *rawEspnSummaryDoc) (*domain.VenueInfo, []domain.OfficialInfo) {
	var venue *domain.VenueInfo
	name := strings.TrimSpace(summary.GameInfo.Venue.FullName)
	city := strings.TrimSpace(summary.GameInfo.Venue.Address.City)
	country := strings.TrimSpace(summary.GameInfo.Venue.Address.Country)
	att := summary.GameInfo.Attendance
	if name != "" || att > 0 {
		venue = &domain.VenueInfo{Name: name, City: city, Country: country, Attendance: att, Source: "ESPN"}
	}
	var officials []domain.OfficialInfo
	for _, o := range summary.GameInfo.Officials {
		dName := strings.TrimSpace(o.DisplayName)
		if dName == "" {
			continue
		}
		officials = append(officials, domain.OfficialInfo{
			Name: dName,
			Role: strings.TrimSpace(o.Position.Name),
		})
	}
	return venue, officials
}

func applyRosterStats(entry *domain.RawRosterEntry, stats []rawSummaryRosterStat) {
	for _, st := range stats {
		val := intFromStat(st.DisplayValue)
		switch strings.ToLower(strings.TrimSpace(st.Name)) {
		case "totalgoals", "goals":
			entry.Goals = val
			entry.HasStats = true
		case "goalassists", "assists":
			entry.Assists = val
			entry.HasStats = true
		case "totalshots", "shots":
			entry.Shots = val
			entry.HasStats = true
		case "shotsontarget":
			entry.ShotsOnTarget = val
			entry.HasStats = true
		case "saves":
			entry.Saves = val
			entry.HasStats = true
		case "foulscommitted":
			entry.FoulsCommitted = val
			entry.HasStats = true
		case "yellowcards":
			entry.YellowCards = val
			entry.HasStats = true
		case "redcards":
			entry.RedCards = val
			entry.HasStats = true
		}
	}
}

func intFromStat(disp string) int {
	v, err := strconv.Atoi(strings.TrimSpace(disp))
	if err != nil || v < 0 {
		return 0
	}
	return v
}

func pickPlayParticipants(cp rawCorePlayItem, athleteNames map[string]string) (pID, pName, aID, aName string) {
	for _, part := range cp.Participants {
		id := nonEmptyStr(part.Athlete.ID, extractRefID(part.Athlete.Ref))
		name := nonEmptyStr(part.Athlete.DisplayName, athleteNames[id])
		role := strings.ToLower(part.Role + " " + part.Type)
		if strings.Contains(role, "assist") || strings.Contains(role, "passer") || strings.Contains(role, "out") {
			if aID == "" {
				aID, aName = id, name
			}
			continue
		}
		if pID == "" {
			pID, pName = id, name
		} else if aID == "" {
			aID, aName = id, name
		}
	}
	return pID, pName, aID, aName
}
