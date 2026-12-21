package postgres

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// GetVerdict returns the stored verdict of a video, if it was judged before.
func (r *Repository) GetVerdict(ctx context.Context, videoID string) (domain.VideoVerdict, bool, error) {
	var v domain.VideoVerdict
	var goals *int
	var conf *float32
	var model *string
	err := r.pool.QueryRow(ctx, `
		SELECT verdict_kind, goals_shown, verdict_confidence, verdict_model, verdict_at
		FROM official_videos WHERE video_id = $1 AND verdict_kind IS NOT NULL`, videoID).
		Scan(&v.Kind, &goals, &conf, &model, &v.At)
	if errors.Is(err, pgx.ErrNoRows) {
		return v, false, nil
	}
	if err != nil {
		return v, false, fmt.Errorf("query verdict: %w", err)
	}
	if goals != nil {
		v.GoalsShown = *goals
	}
	if conf != nil {
		v.Confidence = float64(*conf)
	}
	if model != nil {
		v.Model = *model
	}
	return v, true, nil
}

// SaveVerdict stores the verdict on the cataloged video, inserting a minimal catalog row if needed
// so RSS/API candidates never silently lose their verdict and re-burn daily Gemini budget.
func (r *Repository) SaveVerdict(ctx context.Context, videoID string, v domain.VideoVerdict) error {
	tag, err := r.pool.Exec(ctx, `
		UPDATE official_videos SET verdict_kind = $2, goals_shown = $3, verdict_confidence = $4,
		       verdict_model = $5, verdict_at = $6 WHERE video_id = $1`,
		videoID, v.Kind, v.GoalsShown, float32(v.Confidence), v.Model, v.At)
	if err != nil {
		return fmt.Errorf("save verdict: %w", err)
	}
	if tag.RowsAffected() == 0 {
		_, insErr := r.pool.Exec(ctx, `
			INSERT INTO official_videos (video_id, channel_id, title, published_at, verdict_kind, goals_shown, verdict_confidence, verdict_model, verdict_at)
			VALUES ($1, 'UNKNOWN', '', NOW(), $2, $3, $4, $5, $6)
			ON CONFLICT (video_id) DO UPDATE SET
			  verdict_kind = EXCLUDED.verdict_kind,
			  goals_shown = EXCLUDED.goals_shown,
			  verdict_confidence = EXCLUDED.verdict_confidence,
			  verdict_model = EXCLUDED.verdict_model,
			  verdict_at = EXCLUDED.verdict_at`,
			videoID, v.Kind, v.GoalsShown, float32(v.Confidence), v.Model, v.At)
		if insErr != nil {
			return fmt.Errorf("insert verdict row: %w", insErr)
		}
	}
	return nil
}

// GetVerdicts returns the stored verdicts of the given videos, keyed by video id.
func (r *Repository) GetVerdicts(ctx context.Context, ids []string) (map[string]domain.VideoVerdict, error) {
	out := map[string]domain.VideoVerdict{}
	rows, err := r.pool.Query(ctx, `
		SELECT video_id, verdict_kind, COALESCE(goals_shown, 0), COALESCE(verdict_confidence, 0)
		FROM official_videos WHERE video_id = ANY($1) AND verdict_kind IS NOT NULL`, ids)
	if err != nil {
		return nil, fmt.Errorf("query verdicts: %w", err)
	}
	defer rows.Close()
	for rows.Next() {
		var id string
		var v domain.VideoVerdict
		var conf float32
		if err := rows.Scan(&id, &v.Kind, &v.GoalsShown, &conf); err != nil {
			return nil, fmt.Errorf("scan verdict: %w", err)
		}
		v.Confidence = float64(conf)
		out[id] = v
	}
	return out, rows.Err()
}
