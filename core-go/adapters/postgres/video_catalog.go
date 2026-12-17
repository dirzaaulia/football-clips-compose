package postgres

import (
	"context"
	"fmt"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/jackc/pgx/v5"
)

// SaveCatalogVideos records uploads of official channels.
func (r *Repository) SaveCatalogVideos(ctx context.Context, videos []domain.VideoCandidate) error {
	batch := &pgx.Batch{}
	for _, v := range videos {
		if v.VideoID == "" || v.ChannelID == nil || v.PublishedAt == nil {
			continue
		}
		batch.Queue(`INSERT INTO official_videos (video_id, channel_id, title, published_at) VALUES ($1, $2, $3, $4)
			ON CONFLICT (video_id) DO UPDATE SET title = EXCLUDED.title`, v.VideoID, *v.ChannelID, v.Title, *v.PublishedAt)
	}
	if batch.Len() == 0 {
		return nil
	}
	if err := r.pool.SendBatch(ctx, batch).Close(); err != nil {
		return fmt.Errorf("save catalog videos: %w", err)
	}
	return nil
}

// CatalogVideos returns uploads of the given channels published inside the window, newest first.
func (r *Repository) CatalogVideos(
	ctx context.Context,
	channelIDs []string,
	from, to time.Time,
) ([]domain.VideoCandidate, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT v.video_id, v.channel_id, v.title, v.published_at, COALESCE(c.title, '')
		FROM official_videos v LEFT JOIN official_channels c ON c.channel_id = v.channel_id
		WHERE v.channel_id = ANY($1) AND v.published_at BETWEEN $2 AND $3
		ORDER BY v.published_at DESC`, channelIDs, from, to)
	if err != nil {
		return nil, fmt.Errorf("query catalog videos: %w", err)
	}
	defer rows.Close()
	var out []domain.VideoCandidate
	for rows.Next() {
		var videoID, channelID, title, channel string
		var published time.Time
		if err := rows.Scan(&videoID, &channelID, &title, &published, &channel); err != nil {
			return nil, fmt.Errorf("scan catalog video: %w", err)
		}
		out = append(out, domain.VideoCandidate{
			VideoID: videoID, ChannelID: &channelID, Title: title, PublishedAt: &published,
			ChannelTitle: &channel, ChannelHandle: channel, IsEmbeddable: true, WatchabilityPct: 100, Source: "CATALOG",
		})
	}
	return out, rows.Err()
}

// ChannelScanStates returns, per active channel, how far its uploads were already read (zero time: never).
func (r *Repository) ChannelScanStates(ctx context.Context) (map[string]time.Time, error) {
	rows, err := r.pool.Query(ctx, `SELECT channel_id, scanned_through FROM official_channels WHERE status = 'active'`)
	if err != nil {
		return nil, fmt.Errorf("query scan states: %w", err)
	}
	defer rows.Close()
	out := map[string]time.Time{}
	for rows.Next() {
		var id string
		var through *time.Time
		if err := rows.Scan(&id, &through); err != nil {
			return nil, fmt.Errorf("scan state: %w", err)
		}
		if through == nil {
			out[id] = time.Time{}
			continue
		}
		out[id] = *through
	}
	return out, rows.Err()
}

// MarkChannelScanned stores the point up to which a channel's uploads are cataloged.
func (r *Repository) MarkChannelScanned(ctx context.Context, channelID string, through time.Time) error {
	_, err := r.pool.Exec(ctx, `UPDATE official_channels SET scanned_through = $2 WHERE channel_id = $1`, channelID, through)
	if err != nil {
		return fmt.Errorf("mark channel scanned: %w", err)
	}
	return nil
}

// SeasonStart is the kickoff of the first match of the active season.
func (r *Repository) SeasonStart(ctx context.Context) (time.Time, error) {
	var start time.Time
	err := r.pool.QueryRow(ctx,
		`SELECT COALESCE(MIN(utc_date), NOW()) FROM matches WHERE season = public.active_season()`).Scan(&start)
	if err != nil {
		return time.Time{}, fmt.Errorf("query season start: %w", err)
	}
	return start, nil
}

// CatalogTitle returns the cataloged title of a video ("" when it was never cataloged).
func (r *Repository) CatalogTitle(ctx context.Context, videoID string) (string, error) {
	var title string
	err := r.pool.QueryRow(ctx,
		`SELECT COALESCE((SELECT title FROM official_videos WHERE video_id = $1), '')`, videoID).Scan(&title)
	if err != nil {
		return "", fmt.Errorf("query catalog title: %w", err)
	}
	return title, nil
}

// CatalogVideo returns one cataloged upload.
func (r *Repository) CatalogVideo(ctx context.Context, videoID string) (domain.VideoCandidate, error) {
	var channelID, title, channel string
	var published time.Time
	err := r.pool.QueryRow(ctx, `
		SELECT v.channel_id, v.title, v.published_at, COALESCE(c.title, '')
		FROM official_videos v LEFT JOIN official_channels c ON c.channel_id = v.channel_id
		WHERE v.video_id = $1`, videoID).Scan(&channelID, &title, &published, &channel)
	if err != nil {
		return domain.VideoCandidate{}, fmt.Errorf("query catalog video: %w", err)
	}
	return domain.VideoCandidate{
		VideoID: videoID, ChannelID: &channelID, Title: title, PublishedAt: &published,
		ChannelTitle: &channel, ChannelHandle: channel,
	}, nil
}
