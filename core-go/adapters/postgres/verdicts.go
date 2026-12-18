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

// SaveVerdict stores the verdict on the cataloged video.
func (r *Repository) SaveVerdict(ctx context.Context, videoID string, v domain.VideoVerdict) error {
	_, err := r.pool.Exec(ctx, `
		UPDATE official_videos SET verdict_kind = $2, goals_shown = $3, verdict_confidence = $4,
		       verdict_model = $5, verdict_at = $6 WHERE video_id = $1`,
		videoID, v.Kind, v.GoalsShown, float32(v.Confidence), v.Model, v.At)
	if err != nil {
		return fmt.Errorf("save verdict: %w", err)
	}
	return nil
}
