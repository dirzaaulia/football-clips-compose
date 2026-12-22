package postgres

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// AddAlternateHighlights appends alternate videos to highlight_videos (never primary or backup), skipping
// duplicates and keeping at most domain.MaxCoverageSet entries.
func (r *Repository) AddAlternateHighlights(ctx context.Context, matchID int64, alts []domain.VideoMetadata) error {
	payload, err := json.Marshal(alts)
	if err != nil {
		return fmt.Errorf("encode alternates: %w", err)
	}
	_, err = r.pool.Exec(ctx, `
		UPDATE matches m
		SET highlight_videos = (
		    SELECT COALESCE(jsonb_agg(e ORDER BY ord), '[]'::jsonb) FROM (
		        SELECT e, ord FROM jsonb_array_elements(
		            CASE WHEN jsonb_typeof(m.highlight_videos) = 'array' THEN m.highlight_videos ELSE '[]'::jsonb END
		        ) WITH ORDINALITY AS t(e, ord)
		        UNION ALL
		        SELECT n.e, 1000 + n.ord FROM jsonb_array_elements($2::jsonb) WITH ORDINALITY AS n(e, ord)
		        WHERE NOT EXISTS (
		            SELECT 1 FROM jsonb_array_elements(
		                CASE WHEN jsonb_typeof(m.highlight_videos) = 'array' THEN m.highlight_videos ELSE '[]'::jsonb END
		            ) o WHERE o->>'video_id' = n.e->>'video_id'
		        )
		        ORDER BY ord LIMIT $3
		    ) x),
		    updated_at = NOW()
		WHERE m.id = $1 AND m.season >= public.active_season()`, matchID, payload, domain.MaxCoverageSet)
	if err != nil {
		return fmt.Errorf("add alternates for match %d: %w", matchID, err)
	}
	return nil
}
