package usecases

import (
	"context"
	"fmt"
	"log/slog"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

const (
	defaultEditorialCooldown = 84 * time.Hour // ~2 tactical dossiers per week
	minEditorialWordCount    = 800
)

// GenerateEditorialArticleUseCase synthesizes and publishes long-form tactical dossiers.
type GenerateEditorialArticleUseCase struct {
	repo   ports.ArticleRepository
	synth  ports.EditorialSynthesizer
	logger *slog.Logger
}

// NewGenerateEditorialArticleUseCase instantiates the tactical article generation interactor.
func NewGenerateEditorialArticleUseCase(
	repo ports.ArticleRepository,
	synth ports.EditorialSynthesizer,
	logger *slog.Logger,
) *GenerateEditorialArticleUseCase {
	return &GenerateEditorialArticleUseCase{
		repo:   repo,
		synth:  synth,
		logger: logger,
	}
}

// Execute checks cooldowns, picks an uncovered high-profile match, enforces >= 800 words, and publishes.
func (uc *GenerateEditorialArticleUseCase) Execute(ctx context.Context, now time.Time) (bool, error) {
	lastAt, err := uc.repo.LastGeneratedArticleTime(ctx)
	if err != nil {
		return false, fmt.Errorf("check editorial cooldown: %w", err)
	}
	if !lastAt.IsZero() && now.Sub(lastAt) < defaultEditorialCooldown {
		return false, nil
	}

	target, err := uc.pickNextCandidateMatch(ctx)
	if err != nil || target == nil {
		return false, err
	}

	article, err := uc.synth.SynthesizeTacticalArticle(ctx, *target)
	if err != nil {
		return false, fmt.Errorf("synthesize tactical article: %w", err)
	}
	if err := article.Validate(minEditorialWordCount); err != nil {
		return false, fmt.Errorf("editorial quality gate rejected article %q: %w", article.Slug, err)
	}
	if err := uc.repo.InsertEditorialArticle(ctx, *article); err != nil {
		return false, fmt.Errorf("persist editorial article: %w", err)
	}

	uc.logger.Info("[EDITORIAL_PUBLISHED]",
		slog.String("slug", article.Slug),
		slog.Int("word_count", article.WordCount),
		slog.String("league", article.RelatedLeague),
	)
	return true, nil
}

func (uc *GenerateEditorialArticleUseCase) pickNextCandidateMatch(ctx context.Context) (*domain.Match, error) {
	matches, err := uc.repo.GetRecentHighProfileMatches(ctx, 8)
	if err != nil {
		return nil, fmt.Errorf("fetch candidate matches: %w", err)
	}
	for _, m := range matches {
		slug := domain.BuildEditorialSlug(m)
		exists, err := uc.repo.ArticleSlugExists(ctx, slug)
		if err != nil {
			return nil, err
		}
		if !exists {
			candidate := m
			return &candidate, nil
		}
	}
	return nil, nil
}
