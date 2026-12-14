package postgres

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/jackc/pgx/v5"
)

const selectHighlightReportColumns = `
	SELECT hr.id, hr.match_id,
	       COALESCE(NULLIF(hr.home_team_name, ''), m.home_team_name, ''),
	       COALESCE(NULLIF(hr.away_team_name, ''), m.away_team_name, ''),
	       COALESCE(NULLIF(hr.competition_name, ''), m.competition_name, ''),
	       COALESCE(m.competition_id, ''),
	       COALESCE(m.season, 0),
	       m.utc_date,
	       COALESCE(m.status, ''),
	       m.home_score,
	       m.away_score,
	       hr.reported_video_id,
	       COALESCE(m.highlight_video_id, ''),
	       COALESCE(m.backup_highlight_video_id, ''),
	       m.youtube_region_info,
	       m.backup_youtube_region_info,
	       m.highlight_videos,
	       hr.reason,
	       COALESCE(hr.note, ''),
	       hr.status,
	       COALESCE(hr.discord_message_id, ''),
	       hr.created_at
	FROM highlight_reports hr
	LEFT JOIN matches m ON m.id = hr.match_id`

// GetPendingHighlightReports returns newly submitted highlight reports enriched with match metadata.
func (r *Repository) GetPendingHighlightReports(ctx context.Context, limit int) ([]domain.HighlightReport, error) {
	query := selectHighlightReportColumns + `
		WHERE hr.status = 'pending'
		ORDER BY hr.created_at ASC
		LIMIT $1`
	rows, err := r.pool.Query(ctx, query, limit)
	if err != nil {
		return nil, fmt.Errorf("query pending highlight reports: %w", err)
	}
	defer rows.Close()

	var reports []domain.HighlightReport
	for rows.Next() {
		rep, scanErr := scanHighlightReport(rows)
		if scanErr != nil {
			return nil, fmt.Errorf("scan highlight report: %w", scanErr)
		}
		reports = append(reports, rep)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate pending highlight reports: %w", err)
	}
	return reports, nil
}

// GetHighlightReportByID loads a single highlight report enriched with live match metadata.
func (r *Repository) GetHighlightReportByID(ctx context.Context, reportID int64) (*domain.HighlightReport, error) {
	query := selectHighlightReportColumns + ` WHERE hr.id = $1`
	rep, err := scanHighlightReport(r.pool.QueryRow(ctx, query, reportID))
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("query highlight report by id: %w", err)
	}
	return &rep, nil
}

func scanHighlightReport(scanner interface{ Scan(...any) error }) (domain.HighlightReport, error) {
	var rep domain.HighlightReport
	var regStr, backupRegStr, videosStr *string
	err := scanner.Scan(
		&rep.ID, &rep.MatchID, &rep.HomeTeamName, &rep.AwayTeamName,
		&rep.CompetitionName, &rep.CompetitionID, &rep.Season, &rep.MatchUTCDate,
		&rep.MatchStatus, &rep.HomeScore, &rep.AwayScore, &rep.ReportedVideoID,
		&rep.PrimaryVideoID, &rep.BackupVideoID, &regStr, &backupRegStr, &videosStr,
		&rep.Reason, &rep.Note, &rep.Status, &rep.DiscordMessageID, &rep.CreatedAt,
	)
	if err != nil {
		return domain.HighlightReport{}, err
	}
	rep.PrimaryRegionInfo = decodeRegionJSON(regStr)
	rep.BackupRegionInfo = decodeRegionJSON(backupRegStr)
	rep.HighlightVideos = decodeVideosJSON(videosStr)
	return rep, nil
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

// GetExcludedVideoIDsForMatch returns only operator-confirmed resynced video IDs so sweeps skip them.
func (r *Repository) GetExcludedVideoIDsForMatch(ctx context.Context, matchID int64) ([]string, error) {
	rows, err := r.pool.Query(ctx,
		`SELECT DISTINCT reported_video_id FROM highlight_reports WHERE match_id = $1 AND status = 'resynced'`,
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

// CountDistinctReportsForVideo returns the number of unique reporters for a match video.
func (r *Repository) CountDistinctReportsForVideo(ctx context.Context, matchID int64, videoID string) (int, error) {
	var count int
	err := r.pool.QueryRow(ctx, `
		SELECT COUNT(DISTINCT COALESCE(NULLIF(device_id, ''), id::text))
		FROM highlight_reports
		WHERE match_id = $1 AND reported_video_id = $2 AND status IN ('pending', 'notified', 'auto_verified')`,
		matchID, videoID,
	).Scan(&count)
	if err != nil {
		return 0, fmt.Errorf("count distinct reports: %w", err)
	}
	return count, nil
}

// ResetMatchHighlightSlots clears reported primary/backup slots and resets sweep state for resync.
func (r *Repository) ResetMatchHighlightSlots(
	ctx context.Context,
	matchID int64,
	clearPrimary, clearBackup bool,
	excludedIDs []string,
) error {
	resetReg, _ := json.Marshal(&domain.RegionInfo{Terminal: false, Status: "RESYNC_PENDING"})
	query := `
		UPDATE matches
		SET highlight_video_id = CASE WHEN $2 THEN NULL ELSE highlight_video_id END,
		    youtube_region_info = CASE WHEN $2 THEN $5::jsonb ELSE youtube_region_info END,
		    last_youtube_check = CASE WHEN $2 THEN NULL ELSE last_youtube_check END,
		    backup_highlight_video_id = CASE WHEN $3 THEN NULL ELSE backup_highlight_video_id END,
		    backup_youtube_region_info = CASE WHEN $3 THEN NULL ELSE backup_youtube_region_info END,
		    highlight_videos = CASE
		        WHEN jsonb_typeof(highlight_videos) != 'array' THEN '[]'::jsonb
		        ELSE COALESCE((
		            SELECT jsonb_agg(el)
		            FROM jsonb_array_elements(highlight_videos) el
		            WHERE NOT (COALESCE(el->>'video_id', '') = ANY($4::text[]))
		        ), '[]'::jsonb)
		    END,
		    updated_at = NOW()
		WHERE id = $1`
	if _, err := r.pool.Exec(ctx, query, matchID, clearPrimary, clearBackup, excludedIDs, resetReg); err != nil {
		return fmt.Errorf("reset match highlight slots: %w", err)
	}
	return nil
}

// GetMatchByID fetches a single match row by ID for operator-triggered resyncs.
func (r *Repository) GetMatchByID(ctx context.Context, matchID int64) (*domain.Match, error) {
	query := `
		SELECT id, competition_id, competition_name, utc_date, status,
		       home_team_name, away_team_name, home_score, away_score,
		       season, updated_at, home_team_id, away_team_id,
		       last_youtube_check, youtube_region_info, highlight_video_id,
		       backup_youtube_region_info, backup_highlight_video_id, highlight_videos
		FROM matches
		WHERE id = $1`

	var m domain.Match
	var regStr, backupRegStr, videosStr *string
	err := r.pool.QueryRow(ctx, query, matchID).Scan(
		&m.ID, &m.CompetitionID, &m.CompetitionName, &m.UTCDate, &m.Status,
		&m.HomeTeamName, &m.AwayTeamName, &m.HomeScore, &m.AwayScore,
		&m.Season, &m.UpdatedAt, &m.HomeTeamID, &m.AwayTeamID,
		&m.LastYouTubeCheck, &regStr, &m.HighlightVideoID,
		&backupRegStr, &m.BackupHighlightVideoID, &videosStr,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("query match by id: %w", err)
	}
	m.RegionInfo = decodeRegionJSON(regStr)
	m.BackupRegionInfo = decodeRegionJSON(backupRegStr)
	m.HighlightVideos = decodeVideosJSON(videosStr)
	return &m, nil
}

func decodeRegionJSON(raw *string) *domain.RegionInfo {
	if raw == nil || *raw == "" {
		return nil
	}
	var reg domain.RegionInfo
	if err := json.Unmarshal([]byte(*raw), &reg); err != nil {
		return nil
	}
	return &reg
}

func decodeVideosJSON(raw *string) []domain.VideoMetadata {
	if raw == nil || *raw == "" {
		return nil
	}
	var vids []domain.VideoMetadata
	if err := json.Unmarshal([]byte(*raw), &vids); err != nil {
		return nil
	}
	return vids
}
