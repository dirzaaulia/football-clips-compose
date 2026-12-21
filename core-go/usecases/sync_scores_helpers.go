package usecases

import (
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func detectMatchNotificationEvent(m domain.Match, prevByID map[int64]domain.Match) string {
	prev, hadPrev := prevByID[m.ID]
	if m.IsLive() {
		if hadPrev && prev.Status != "IN_PLAY" && prev.Status != "PAUSED" && scoreVal(m.HomeScore)+scoreVal(m.AwayScore) == 0 {
			return "kickoff"
		}
		if hadPrev && scoreChanged(prev, m) {
			return "score"
		}
		return ""
	}
	if m.Status == "FINISHED" && hadPrev && prev.Status != "FINISHED" {
		return "fulltime"
	}
	if m.Status == "TIMED" || m.Status == "SCHEDULED" {
		untilKickoff := time.Until(m.UTCDate)
		if untilKickoff > 0 && untilKickoff <= 32*time.Minute {
			return "upcoming"
		}
	}
	return ""
}

func filterPlaceholderFixtures(matches []domain.Match) []domain.Match {
	valid := make([]domain.Match, 0, len(matches))
	for _, m := range matches {
		if !isTBDTeam(m.HomeTeamName) && !isTBDTeam(m.AwayTeamName) {
			valid = append(valid, m)
		}
	}
	return valid
}

func isTBDTeam(name string) bool {
	u := strings.ToUpper(strings.TrimSpace(name))
	return u == "TBD" || strings.HasPrefix(u, "TBD ") || strings.HasSuffix(u, " TBD")
}

func scoreChanged(prev, curr domain.Match) bool {
	return scoreVal(prev.HomeScore) != scoreVal(curr.HomeScore) ||
		scoreVal(prev.AwayScore) != scoreVal(curr.AwayScore) ||
		scoreVal(prev.HomePenalties) != scoreVal(curr.HomePenalties) ||
		scoreVal(prev.AwayPenalties) != scoreVal(curr.AwayPenalties)
}

func scoreVal(v *int) int {
	if v == nil {
		return 0
	}
	return *v
}

func derefTeamID(v *int64) int {
	if v == nil {
		return 0
	}
	return int(*v)
}

func (uc *SyncScoresUseCase) filterMinSeason(matches []domain.Match) []domain.Match {
	kept, skipped := make([]domain.Match, 0, len(matches)), 0
	for _, m := range matches {
		if m.Season < uc.minSeason {
			skipped++
			continue
		}
		kept = append(kept, m)
	}
	if skipped > 0 {
		uc.logger.Info("[MIN_SEASON_SKIPPED]", "min_season", uc.minSeason, "skipped", skipped)
	}
	return kept
}
