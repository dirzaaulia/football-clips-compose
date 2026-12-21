package postgres

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
	"github.com/jackc/pgx/v5"
)

var _ ports.ArticleRepository = (*Repository)(nil)

// GetRecentHighProfileMatches fetches recent finished matches with highlights for tactical dossier synthesis.
func (r *Repository) GetRecentHighProfileMatches(ctx context.Context, limit int) ([]domain.Match, error) {
	query := `
		SELECT id, competition_id, competition_name, utc_date,
		       COALESCE(home_team_name, ''), COALESCE(away_team_name, ''),
		       COALESCE(home_score, 0), COALESCE(away_score, 0)
		FROM public.matches
		WHERE status = 'FINISHED'
		  AND season >= public.active_season()
		  AND utc_date >= NOW() - INTERVAL '14 days'
		  AND highlight_video_id IS NOT NULL
		  AND competition_id IN ('CL', 'PL', 'PD', 'SA', 'BL1', 'FL1', 'UNL')
		ORDER BY utc_date DESC
		LIMIT $1`

	rows, err := r.pool.Query(ctx, query, limit)
	if err != nil {
		return nil, fmt.Errorf("query high profile matches: %w", err)
	}
	defer rows.Close()

	var matches []domain.Match
	for rows.Next() {
		var m domain.Match
		if err := rows.Scan(
			&m.ID, &m.CompetitionID, &m.CompetitionName, &m.UTCDate,
			&m.HomeTeamName, &m.AwayTeamName, &m.HomeScore, &m.AwayScore,
		); err != nil {
			return nil, fmt.Errorf("scan high profile match: %w", err)
		}
		matches = append(matches, m)
	}
	return matches, rows.Err()
}

// ArticleSlugExists checks whether a tactical dossier with the given slug already exists.
func (r *Repository) ArticleSlugExists(ctx context.Context, slug string) (bool, error) {
	var exists bool
	err := r.pool.QueryRow(
		ctx,
		`SELECT EXISTS(SELECT 1 FROM public.editorial_articles WHERE slug = $1)`,
		slug,
	).Scan(&exists)
	if err != nil {
		return false, fmt.Errorf("check article slug exists: %w", err)
	}
	return exists, nil
}

// LastGeneratedArticleTime returns the most recent published_at timestamp for AI-synthesized articles.
func (r *Repository) LastGeneratedArticleTime(ctx context.Context) (time.Time, error) {
	var ts time.Time
	err := r.pool.QueryRow(
		ctx,
		`SELECT published_at FROM public.editorial_articles WHERE source = 'ai_tactical_lab' ORDER BY published_at DESC LIMIT 1`,
	).Scan(&ts)
	if errors.Is(err, pgx.ErrNoRows) {
		return time.Time{}, nil
	}
	if err != nil {
		return time.Time{}, fmt.Errorf("query last generated article time: %w", err)
	}
	return ts, nil
}

// InsertEditorialArticle persists a validated editorial dossier into public.editorial_articles.
func (r *Repository) InsertEditorialArticle(ctx context.Context, a domain.EditorialArticle) error {
	query := `
		INSERT INTO public.editorial_articles (
			slug, title, subtitle, author_name, author_role, author_avatar, author_bio,
			published_at, updated_at, read_time, category, tags, excerpt, hero_image,
			content, key_tactical_takeaways, related_league, status, source, word_count
		) VALUES (
			$1, $2, $3, $4, $5, $6, $7,
			$8, $9, $10, $11, $12, $13, $14,
			$15, $16, $17, $18, $19, $20
		)
		ON CONFLICT (slug) DO NOTHING`

	_, err := r.pool.Exec(
		ctx, query,
		a.Slug, a.Title, a.Subtitle, a.AuthorName, a.AuthorRole, a.AuthorAvatar, a.AuthorBio,
		a.PublishedAt, a.UpdatedAt, a.ReadTime, a.Category, a.Tags, a.Excerpt, a.HeroImage,
		a.Content, a.KeyTacticalTakeaways, a.RelatedLeague, a.Status, a.Source, a.WordCount,
	)
	if err != nil {
		return fmt.Errorf("insert editorial article: %w", err)
	}
	return nil
}
