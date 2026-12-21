package postgres

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// GetAuditMatches returns active-season finished matches that either carry a highlight or are past the
// 72h grace period without one, with the region info and highlight_videos needed by the daily audit.
func (r *Repository) GetAuditMatches(ctx context.Context) ([]domain.Match, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT id, competition_id, utc_date, home_team_name, away_team_name,
		       home_score, away_score,
		       highlight_video_id, backup_highlight_video_id,
		       youtube_region_info::text, backup_youtube_region_info::text, highlight_videos::text,
		       last_youtube_check
		FROM matches
		WHERE status = 'FINISHED' AND season >= public.active_season()
		  AND (COALESCE(highlight_video_id, '') <> '' OR utc_date < NOW() - INTERVAL '72 hours')`)
	if err != nil {
		return nil, fmt.Errorf("query audit matches: %w", err)
	}
	defer rows.Close()
	var out []domain.Match
	for rows.Next() {
		var m domain.Match
		var reg, breg, hv *string
		if err := rows.Scan(&m.ID, &m.CompetitionID, &m.UTCDate, &m.HomeTeamName, &m.AwayTeamName,
			&m.HomeScore, &m.AwayScore,
			&m.HighlightVideoID, &m.BackupHighlightVideoID, &reg, &breg, &hv, &m.LastYouTubeCheck); err != nil {
			return nil, fmt.Errorf("scan audit match: %w", err)
		}
		m.RegionInfo, m.BackupRegionInfo = decodeRegion(reg), decodeRegion(breg)
		if hv != nil && *hv != "" {
			_ = json.Unmarshal([]byte(*hv), &m.HighlightVideos)
		}
		out = append(out, m)
	}
	return out, rows.Err()
}

func decodeRegion(raw *string) *domain.RegionInfo {
	if raw == nil || *raw == "" {
		return nil
	}
	var reg domain.RegionInfo
	if json.Unmarshal([]byte(*raw), &reg) != nil {
		return nil
	}
	return &reg
}

// SaveAuditEvent stores a daily-audit result in worker_events so Telemetry Hub and alerts can read it.
func (r *Repository) SaveAuditEvent(ctx context.Context, level, action, message string, metadata any) error {
	payload, err := json.Marshal(metadata)
	if err != nil {
		return fmt.Errorf("marshal audit metadata: %w", err)
	}
	_, err = r.pool.Exec(ctx,
		`INSERT INTO worker_events (level, subsystem, action, message, metadata) VALUES ($1, 'HIGHLIGHT', $2, $3, $4)`,
		level, action, message, payload)
	if err != nil {
		return fmt.Errorf("save audit event: %w", err)
	}
	return nil
}

// EnsureHighlightVideoEntry makes highlight_videos carry exactly one entry for the given role (PRIMARY/BACKUP),
// so the jsonb rail stays consistent with the linked columns. Active season only.
func (r *Repository) EnsureHighlightVideoEntry(ctx context.Context, matchID int64, meta domain.VideoMetadata) error {
	metaJSON, err := json.Marshal(meta)
	if err != nil {
		return fmt.Errorf("marshal video metadata: %w", err)
	}
	_, err = r.pool.Exec(ctx, `
		UPDATE matches
		SET highlight_videos = COALESCE((
		        SELECT jsonb_agg(e) FROM jsonb_array_elements(
		            CASE WHEN jsonb_typeof(highlight_videos) = 'array' THEN highlight_videos ELSE '[]'::jsonb END) e
		        WHERE e->>'role' IS DISTINCT FROM $2 AND e->>'video_id' IS DISTINCT FROM $3
		    ), '[]'::jsonb) || jsonb_build_array($1::jsonb),
		    updated_at = NOW()
		WHERE id = $4 AND season >= public.active_season()`, metaJSON, meta.Role, meta.VideoID, matchID)
	if err != nil {
		return fmt.Errorf("ensure highlight entry for match %d: %w", matchID, err)
	}
	return nil
}
