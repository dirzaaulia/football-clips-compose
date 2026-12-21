package espn

import (
	"strconv"
	"strings"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type rawEspnSummaryDoc struct {
	Header     rawSummaryHeader       `json:"header"`
	Rosters    []rawSummaryRoster     `json:"rosters"`
	Boxscore   rawSummaryBoxscore     `json:"boxscore"`
	Commentary []rawSummaryCommentary `json:"commentary"`
	KeyEvents  []rawCorePlayItem      `json:"keyEvents"`
}

type rawSummaryHeader struct {
	Competitions []struct {
		Status struct {
			Type struct {
				State string `json:"state"`
				Name  string `json:"name"`
			} `json:"type"`
		} `json:"status"`
		Competitors []rawSummaryCompetitor `json:"competitors"`
	} `json:"competitions"`
}

type rawSummaryCompetitor struct {
	HomeAway string `json:"homeAway"`
	Score    string `json:"score"`
	Team     struct {
		ID           string `json:"id"`
		DisplayName  string `json:"displayName"`
		Abbreviation string `json:"abbreviation"`
		Color        string `json:"color"`
		Logo         string `json:"logo"`
	} `json:"team"`
}

type rawSummaryRoster struct {
	HomeAway  string `json:"homeAway"`
	Formation string `json:"formation"`
	Team      struct {
		ID          string `json:"id"`
		DisplayName string `json:"displayName"`
		Color       string `json:"color"`
	} `json:"team"`
	Roster []struct {
		Starter bool   `json:"starter"`
		Jersey  string `json:"jersey"`
		Athlete struct {
			ID          string `json:"id"`
			DisplayName string `json:"displayName"`
		} `json:"athlete"`
		Position struct {
			Abbreviation string `json:"abbreviation"`
		} `json:"position"`
	} `json:"roster"`
}

type rawSummaryBoxscore struct {
	Teams []struct {
		HomeAway string `json:"homeAway"`
		Team     struct {
			ID string `json:"id"`
		} `json:"team"`
		Statistics []struct {
			Name         string `json:"name"`
			Label        string `json:"label"`
			DisplayValue string `json:"displayValue"`
		} `json:"statistics"`
	} `json:"teams"`
}

type rawSummaryCommentary struct {
	Sequence int    `json:"sequence"`
	Text     string `json:"text"`
	Time     struct {
		DisplayValue string `json:"displayValue"`
	} `json:"time"`
	Play *rawCorePlayItem `json:"play"`
}

type rawCorePlaysPage struct {
	Count     int               `json:"count"`
	PageIndex int               `json:"pageIndex"`
	PageCount int               `json:"pageCount"`
	Items     []rawCorePlayItem `json:"items"`
}

type rawCorePlayItem struct {
	ID             string   `json:"id"`
	SequenceNumber string   `json:"sequenceNumber"`
	Text           string   `json:"text"`
	ScoringPlay    bool     `json:"scoringPlay"`
	FieldPosX      *float64 `json:"fieldPositionX"`
	FieldPosY      *float64 `json:"fieldPositionY"`
	FieldPos2X     *float64 `json:"fieldPosition2X"`
	FieldPos2Y     *float64 `json:"fieldPosition2Y"`
	GoalPosY       *float64 `json:"goalPositionY"`
	ContactType    string   `json:"contactType"`
	Period         struct {
		Number int `json:"number"`
	} `json:"period"`
	Clock struct {
		DisplayValue string `json:"displayValue"`
	} `json:"clock"`
	Type struct {
		ID   string `json:"id"`
		Type string `json:"type"`
		Text string `json:"text"`
	} `json:"type"`
	Team struct {
		Ref         string `json:"$ref"`
		ID          string `json:"id"`
		DisplayName string `json:"displayName"`
	} `json:"team"`
	Participants []struct {
		Athlete struct {
			Ref         string `json:"$ref"`
			ID          string `json:"id"`
			DisplayName string `json:"displayName"`
		} `json:"athlete"`
	} `json:"participants"`
}

func parseSummaryAndPlays(
	matchID int64,
	compCode string,
	meta *domain.Match,
	summary *rawEspnSummaryDoc,
	corePlays []rawCorePlayItem,
) *domain.RawTacticsInput {
	homeTeam, awayTeam := extractTeamMetas(meta, summary)
	rosters, athleteNames := extractRosters(summary)
	stats := extractAlignedTeamStats(summary, homeTeam.ID, awayTeam.ID)
	plays := mergePlays(summary, corePlays, homeTeam, awayTeam, athleteNames)
	plays = appendMissingKeyEvents(plays, summary.KeyEvents, homeTeam, awayTeam, athleteNames)
	status := resolveHeaderStatus(meta, summary)

	return &domain.RawTacticsInput{
		MatchID:         matchID,
		CompetitionCode: compCode,
		Status:          status,
		HomeTeam:        homeTeam,
		AwayTeam:        awayTeam,
		TeamStats:       stats,
		Rosters:         rosters,
		Plays:           plays,
		SummaryCount:    len(summary.Commentary),
		CorePlaysCount:  len(corePlays),
	}
}

func extractTeamMetas(meta *domain.Match, summary *rawEspnSummaryDoc) (domain.TacticsTeamMeta, domain.TacticsTeamMeta) {
	home, away := baseTeamMetas(meta)
	if len(summary.Header.Competitions) > 0 {
		for _, comp := range summary.Header.Competitions[0].Competitors {
			if strings.EqualFold(comp.HomeAway, "away") {
				away = mergeCompetitorMeta(away, comp, "#38BDF8")
			} else {
				home = mergeCompetitorMeta(home, comp, "#DFFF00")
			}
		}
	}
	for _, r := range summary.Rosters {
		if strings.EqualFold(r.HomeAway, "away") {
			away.Formation = nonEmptyStr(r.Formation, away.Formation)
		} else {
			home.Formation = nonEmptyStr(r.Formation, home.Formation)
		}
	}
	return home, away
}

// baseTeamMetas seeds team metadata from the stored match row (if any).
func baseTeamMetas(meta *domain.Match) (domain.TacticsTeamMeta, domain.TacticsTeamMeta) {
	home := domain.TacticsTeamMeta{Color: "#DFFF00"}
	away := domain.TacticsTeamMeta{Color: "#38BDF8"}
	if meta == nil {
		return home, away
	}
	home.Name, away.Name = meta.HomeTeamName, meta.AwayTeamName
	if meta.HomeTeamCrest != nil {
		home.Crest = *meta.HomeTeamCrest
	}
	if meta.AwayTeamCrest != nil {
		away.Crest = *meta.AwayTeamCrest
	}
	if meta.HomeScore != nil {
		home.Score = *meta.HomeScore
	}
	if meta.AwayScore != nil {
		away.Score = *meta.AwayScore
	}
	return home, away
}

// mergeCompetitorMeta overlays ESPN competitor data on prev, keeping prev values
// where ESPN omits them. Formation is reset; it is filled from rosters later.
func mergeCompetitorMeta(prev domain.TacticsTeamMeta, comp rawSummaryCompetitor, defaultColor string) domain.TacticsTeamMeta {
	score := prev.Score
	if parsed, err := strconv.Atoi(comp.Score); err == nil {
		score = parsed
	}
	return domain.TacticsTeamMeta{
		ID: comp.Team.ID, Name: nonEmptyStr(comp.Team.DisplayName, prev.Name),
		ShortName: comp.Team.Abbreviation, Crest: nonEmptyStr(comp.Team.Logo, prev.Crest),
		Color: normalizeHexColor(comp.Team.Color, defaultColor), Score: score,
	}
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

func playDedupSig(minute int, typeText, player string) string {
	return strconv.Itoa(minute) + "|" + strings.ToLower(strings.TrimSpace(typeText)) + "|" + strings.ToLower(strings.TrimSpace(player))
}
