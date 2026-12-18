package postgres

import (
	"encoding/json"
	"fmt"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/jackc/pgx/v5"
)

// scanHighlightCandidates scans rows with the column order shared by
// pendingHighlightsSQL and archiveBackfillSQL.
// Malformed region-info JSON is ignored (left nil) rather than failing the batch.
func scanHighlightCandidates(rows pgx.Rows) ([]domain.Match, error) {
	var matches []domain.Match
	for rows.Next() {
		var m domain.Match
		var regStr, backupRegStr, videosStr *string
		if err := rows.Scan(
			&m.ID, &m.CompetitionID, &m.CompetitionName, &m.UTCDate, &m.Status,
			&m.HomeTeamName, &m.AwayTeamName, &m.HomeScore, &m.AwayScore,
			&m.Season, &m.UpdatedAt, &m.HomeTeamID, &m.AwayTeamID,
			&m.LastYouTubeCheck, &regStr, &m.HighlightVideoID,
			&m.BackupHighlightVideoID, &backupRegStr, &videosStr,
		); err != nil {
			return nil, fmt.Errorf("scan highlight candidate: %w", err)
		}
		m.RegionInfo = decodeRegionInfo(regStr)
		m.BackupRegionInfo = decodeRegionInfo(backupRegStr)
		m.HighlightVideos = decodeVideosJSON(videosStr)
		matches = append(matches, m)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate highlight candidates: %w", err)
	}
	return matches, nil
}

func decodeRegionInfo(raw *string) *domain.RegionInfo {
	if raw == nil || *raw == "" {
		return nil
	}
	var reg domain.RegionInfo
	if err := json.Unmarshal([]byte(*raw), &reg); err != nil {
		return nil
	}
	return &reg
}
