package ports

import (
	"context"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// ArticleRepository defines persistence operations for editorial dossiers in PostgreSQL 16.
type ArticleRepository interface {
	GetRecentHighProfileMatches(ctx context.Context, limit int) ([]domain.Match, error)
	ArticleSlugExists(ctx context.Context, slug string) (bool, error)
	LastGeneratedArticleTime(ctx context.Context) (time.Time, error)
	InsertEditorialArticle(ctx context.Context, article domain.EditorialArticle) error
}

// EditorialSynthesizer generates grounded fan-style match reports via AI Gateway.
type EditorialSynthesizer interface {
	SynthesizeMatchReport(
		ctx context.Context,
		match domain.Match,
		facts domain.MatchFactSheet,
	) (*domain.EditorialArticle, error)
}
