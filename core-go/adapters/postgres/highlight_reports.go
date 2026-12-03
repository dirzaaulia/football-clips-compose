package postgres

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/jackc/pgx/v5"
)

// GetPendingHighlightReports returns newly submitted highlight reports awaiting Discord notification.
func (r *Repository) GetPendingHighlightReports(ctx context.Context, limit int) ([]domain.HighlightReport, error) {
	query := `
		SELECT id, match_id, COALESCE(home_team_name, ''), COALESCE(away_team_name, ''),
		       COALESCE(competition_name, ''), reported_video_id, reason,
		       COALESCE(note, ''), status, created_at
		FROM highlight_reports
		WHERE status = 'pending'
		ORDER BY created_at ASC
		LIMIT $1`

	rows, err := r.pool.Query(ctx, query, limit)
	if err != nil {
		return nil, fmt.Errorf("query pending highlight reports: %w", err)
	}
	defer rows.Close()

	var reports []domain.HighlightReport
	for rows.Next() {
		var rep domain.HighlightReport
		if err := rows.Scan(
			&rep.ID, &rep.MatchID, &rep.HomeTeamName, &rep.AwayTeamName,
			&rep.CompetitionName, &rep.ReportedVideoID, &rep.Reason,
			&rep.Note, &rep.Status, &rep.CreatedAt,
		); err != nil {
			return nil, fmt.Errorf("scan highlight report: %w", err)
		}
		reports = append(reports, rep)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate pending highlight reports: %w", err)
	}
	return reports, nil
}

// MarkHighlightReportNotified marks a report as forwarded to Discord and records its message ID.
func (r *Repository) MarkHighlightReportNotified(ctx context.Context, reportID int64, discordMessageID string) error {
	_, err := r.pool.Exec(ctx,
		`UPDATE highlight_reports SET status = 'notified', discord_message_id = $1 WHERE id = $2`,
		discordMessageID, reportID,
	)
	if err != nil {
		return fmt.Errorf("mark report notified: %w", err)
	}
	return nil
}

// MarkHighlightReportResolved updates a report's terminal status ('resynced' or 'dismissed').
func (r *Repository) MarkHighlightReportResolved(ctx context.Context, reportID int64, status string) error {
	_, err := r.pool.Exec(ctx,
		`UPDATE highlight_reports SET status = $1, resolved_at = NOW() WHERE id = $2`,
		status, reportID,
	)
	if err != nil {
		return fmt.Errorf("mark report resolved: %w", err)
	}
	return nil
}

// GetExcludedVideoIDsForMatch returns all reported video IDs for a match so resyncs skip them.
func (r *Repository) GetExcludedVideoIDsForMatch(ctx context.Context, matchID int64) ([]string, error) {
	rows, err := r.pool.Query(ctx,
		`SELECT DISTINCT reported_video_id FROM highlight_reports WHERE match_id = $1 AND status <> 'dismissed'`,
		matchID,
	)
	if err != nil {
		return nil, fmt.Errorf("query excluded video ids: %w", err)
	}
	defer rows.Close()

	var ids []string
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			return nil, fmt.Errorf("scan excluded video id: %w", err)
		}
		if id != "" {
			ids = append(ids, id)
		}
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate excluded video ids: %w", err)
	}
	return ids, nil
}

// GetMatchByID fetches a single match row by ID for operator-triggered resyncs.
func (r *Repository) GetMatchByID(ctx context.Context, matchID int64) (*domain.Match, error) {
	query := `
		SELECT id, competition_id, competition_name, utc_date, status,
		       home_team_name, away_team_name, home_score, away_score,
		       season, updated_at, home_team_id, away_team_id,
		       last_youtube_check, youtube_region_info, highlight_video_id,
		       backup_youtube_region_info, backup_highlight_video_id
		FROM matches
		WHERE id = $1`

	var m domain.Match
	var regStr, backupRegStr *string
	err := r.pool.QueryRow(ctx, query, matchID).Scan(
		&m.ID, &m.CompetitionID, &m.CompetitionName, &m.UTCDate, &m.Status,
		&m.HomeTeamName, &m.AwayTeamName, &m.HomeScore, &m.AwayScore,
		&m.Season, &m.UpdatedAt, &m.HomeTeamID, &m.AwayTeamID,
		&m.LastYouTubeCheck, &regStr, &m.HighlightVideoID,
		&backupRegStr, &m.BackupHighlightVideoID,
	)
	if err == pgx.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("query match by id: %w", err)
	}
	if regStr != nil && *regStr != "" {
		var reg domain.RegionInfo
		if err := json.Unmarshal([]byte(*regStr), &reg); err == nil {
			m.RegionInfo = &reg
		}
	}
	if backupRegStr != nil && *backupRegStr != "" {
		var bReg domain.RegionInfo
		if err := json.Unmarshal([]byte(*backupRegStr), &bReg); err == nil {
			m.BackupRegionInfo = &bReg
		}
	}
	return &m, nil
}
