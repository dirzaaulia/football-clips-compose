package postgres

import (
	"context"
	"encoding/json"
	"fmt"
)

// PromoteOrphanBackups moves the backup into the primary column wherever the primary is gone, so the player is
// never left empty while a working official video exists. Active season only; the push lock keeps it silent.
func (r *Repository) PromoteOrphanBackups(ctx context.Context) (int64, error) {
	tag, err := r.pool.Exec(ctx, `
		UPDATE matches
		SET highlight_video_id = backup_highlight_video_id,
		    youtube_region_info = backup_youtube_region_info,
		    backup_highlight_video_id = NULL,
		    backup_youtube_region_info = NULL,
		    updated_at = NOW()
		WHERE season >= public.active_season()
		  AND COALESCE(highlight_video_id, '') = ''
		  AND COALESCE(backup_highlight_video_id, '') <> ''`)
	if err != nil {
		return 0, fmt.Errorf("promote orphan backups: %w", err)
	}
	return tag.RowsAffected(), nil
}

// ApplyVideoRestriction stores YouTube's current restriction for a linked video. patch only holds what YouTube
// states now (a region restriction, or embeddable=false), so known limits are never silently lifted.
func (r *Repository) ApplyVideoRestriction(ctx context.Context, videoID string, patch map[string]any) (int64, error) {
	body, err := json.Marshal(patch)
	if err != nil {
		return 0, fmt.Errorf("encode restriction: %w", err)
	}
	var changed int64
	for _, q := range []string{
		`UPDATE matches SET youtube_region_info = (COALESCE(youtube_region_info, '{}') - $3::text[]) || $2::jsonb, updated_at = NOW()
		 WHERE highlight_video_id = $1 AND season >= public.active_season()
		   AND NOT COALESCE(youtube_region_info, '{}') @> $2::jsonb`,
		`UPDATE matches SET backup_youtube_region_info = (COALESCE(backup_youtube_region_info, '{}') - $3::text[]) || $2::jsonb, updated_at = NOW()
		 WHERE backup_highlight_video_id = $1 AND season >= public.active_season()
		   AND NOT COALESCE(backup_youtube_region_info, '{}') @> $2::jsonb`,
		`UPDATE matches SET highlight_videos = (
			SELECT jsonb_agg(CASE WHEN e->>'video_id' = $1
				THEN jsonb_set(e, '{youtube_region_info}', (COALESCE(e->'youtube_region_info', '{}'::jsonb) - $3::text[]) || $2::jsonb)
				ELSE e END)
			FROM jsonb_array_elements(highlight_videos) e), updated_at = NOW()
		 WHERE season >= public.active_season() AND jsonb_typeof(highlight_videos) = 'array'
		   AND EXISTS (SELECT 1 FROM jsonb_array_elements(highlight_videos) e WHERE e->>'video_id' = $1)`,
	} {
		tag, err := r.pool.Exec(ctx, q, videoID, body, replacedRestrictionKeys(patch))
		if err != nil {
			return changed, fmt.Errorf("apply restriction for %s: %w", videoID, err)
		}
		changed += tag.RowsAffected()
	}
	return changed, nil
}

// replacedRestrictionKeys drops the old lists when YouTube sends a new restriction, which may switch between
// an allow list and a block list.
func replacedRestrictionKeys(patch map[string]any) []string {
	if patch["allowed"] != nil || patch["blocked"] != nil {
		return []string{"allowed", "blocked", "watchability_pct", "terminal", "status"}
	}
	return []string{}
}
