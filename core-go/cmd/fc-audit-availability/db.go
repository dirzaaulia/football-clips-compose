package main

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/jackc/pgx/v5/pgxpool"
)

type auditMatchRow struct {
	Match         domain.Match
	HasAuditStamp bool
	PrimaryDead   bool
	BackupDead    bool
}

func loadAuditMatches(ctx context.Context, pool *pgxpool.Pool, seasonFilter string) ([]auditMatchRow, error) {
	whereSeason := ""
	switch seasonFilter {
	case "active":
		whereSeason = "AND season >= public.active_season()"
	case "archive":
		whereSeason = "AND season < public.active_season()"
	}

	query := fmt.Sprintf(`
		SELECT id, competition_id, competition_name, utc_date, status,
		       home_team_name, away_team_name, home_score, away_score, season, home_team_id, away_team_id,
		       highlight_video_id, backup_highlight_video_id,
		       youtube_region_info, backup_youtube_region_info,
		       (youtube_region_info ? 'backup_audited_at') AS has_stamp
		FROM matches
		WHERE status = 'FINISHED'
		  AND (
		      (highlight_video_id IS NOT NULL AND highlight_video_id != '')
		      OR (season >= public.active_season() AND utc_date >= NOW() - INTERVAL '45 days'
		          AND COALESCE(youtube_region_info->>'status', '') != 'UNAVAILABLE')
		  )
		  %s
		ORDER BY
		    CASE WHEN highlight_video_id IS NULL OR highlight_video_id = '' THEN 0 ELSE 1 END,
		    CASE WHEN season >= public.active_season() THEN 0 ELSE 1 END,
		    utc_date DESC`, whereSeason)

	rows, err := pool.Query(ctx, query)
	if err != nil {
		return nil, fmt.Errorf("load audit matches: %w", err)
	}
	defer rows.Close()

	var result []auditMatchRow
	for rows.Next() {
		var r auditMatchRow
		var regStr, bRegStr *string
		var hasStamp *bool
		err := rows.Scan(
			&r.Match.ID, &r.Match.CompetitionID, &r.Match.CompetitionName, &r.Match.UTCDate, &r.Match.Status,
			&r.Match.HomeTeamName, &r.Match.AwayTeamName, &r.Match.HomeScore, &r.Match.AwayScore, &r.Match.Season, &r.Match.HomeTeamID, &r.Match.AwayTeamID,
			&r.Match.HighlightVideoID, &r.Match.BackupHighlightVideoID,
			&regStr, &bRegStr, &hasStamp,
		)
		if err != nil {
			return nil, fmt.Errorf("scan audit match: %w", err)
		}
		if regStr != nil && *regStr != "" {
			var reg domain.RegionInfo
			if json.Unmarshal([]byte(*regStr), &reg) == nil {
				r.Match.RegionInfo = &reg
			}
		}
		if bRegStr != nil && *bRegStr != "" {
			var bReg domain.RegionInfo
			if json.Unmarshal([]byte(*bRegStr), &bReg) == nil {
				r.Match.BackupRegionInfo = &bReg
			}
		}
		if hasStamp != nil && *hasStamp {
			r.HasAuditStamp = true
		}
		result = append(result, r)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate audit matches: %w", err)
	}
	return result, nil
}

func saveAuditRegionUpdate(
	ctx context.Context,
	pool *pgxpool.Pool,
	matchID int64,
	primaryReg *domain.RegionInfo,
	backupReg *domain.RegionInfo,
	clearPrimary bool,
	clearBackup bool,
) error {
	var pJSON, bJSON []byte
	if primaryReg != nil {
		pJSON, _ = json.Marshal(primaryReg)
	}
	if backupReg != nil {
		bJSON, _ = json.Marshal(backupReg)
	}

	query := `
		UPDATE matches
		SET highlight_video_id = CASE WHEN $2 THEN NULL ELSE highlight_video_id END,
		    youtube_region_info = CASE WHEN $2 THEN NULL ELSE COALESCE($3::jsonb, youtube_region_info) END,
		    backup_highlight_video_id = CASE WHEN $4 THEN NULL ELSE backup_highlight_video_id END,
		    backup_youtube_region_info = CASE WHEN $4 THEN NULL ELSE COALESCE($5::jsonb, backup_youtube_region_info) END,
		    updated_at = NOW()
		WHERE id = $1`
	_, err := pool.Exec(ctx, query, matchID, clearPrimary, pJSON, clearBackup, bJSON)
	return err
}

func saveBackfillPrimary(
	ctx context.Context,
	pool *pgxpool.Pool,
	matchID int64,
	videoID string,
	reg *domain.RegionInfo,
	meta domain.VideoMetadata,
) error {
	regJSON, _ := json.Marshal(reg)
	vidsJSON, _ := json.Marshal([]domain.VideoMetadata{meta})
	query := `
		UPDATE matches
		SET highlight_video_id = $2,
		    youtube_region_info = $3::jsonb,
		    highlight_videos = $4::jsonb,
		    last_youtube_check = NOW(),
		    updated_at = NOW()
		WHERE id = $1`
	_, err := pool.Exec(ctx, query, matchID, videoID, regJSON, vidsJSON)
	return err
}

func saveBackfillBackup(
	ctx context.Context,
	pool *pgxpool.Pool,
	matchID int64,
	backupVideoID string,
	backupReg *domain.RegionInfo,
	backupMeta domain.VideoMetadata,
) error {
	regJSON, _ := json.Marshal(backupReg)
	metaJSON, _ := json.Marshal(backupMeta)
	query := `
		UPDATE matches
		SET backup_highlight_video_id = COALESCE(NULLIF(backup_highlight_video_id, ''), $2),
		    backup_youtube_region_info = COALESCE(backup_youtube_region_info, $3::jsonb),
		    highlight_videos = CASE
		        WHEN jsonb_typeof(highlight_videos) != 'array' THEN jsonb_build_array($4::jsonb)
		        WHEN EXISTS (
		            SELECT 1 FROM jsonb_array_elements(highlight_videos) el
		            WHERE el->>'video_id' = ($4::jsonb)->>'video_id'
		        ) THEN highlight_videos
		        WHEN jsonb_array_length(highlight_videos) >= 6 THEN highlight_videos
		        ELSE highlight_videos || jsonb_build_array($4::jsonb)
		    END,
		    youtube_region_info = COALESCE(youtube_region_info, '{}'::jsonb) || jsonb_build_object('backup_audited_at', NOW()::text),
		    updated_at = NOW()
		WHERE id = $1`
	_, err := pool.Exec(ctx, query, matchID, backupVideoID, regJSON, metaJSON)
	return err
}

func markBackupAudited(ctx context.Context, pool *pgxpool.Pool, matchID int64) error {
	query := `
		UPDATE matches
		SET youtube_region_info = COALESCE(youtube_region_info, '{}'::jsonb) || jsonb_build_object('backup_audited_at', NOW()::text),
		    updated_at = NOW()
		WHERE id = $1`
	_, err := pool.Exec(ctx, query, matchID)
	return err
}
