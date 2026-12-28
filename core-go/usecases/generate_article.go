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
	defaultEditorialCooldown = 12 * time.Hour // ~2 grounded match reports per day
	minEditorialWordCount    = 420
	maxSynthesisAttempts     = 2
)

// GenerateEditorialArticleUseCase synthesizes and publishes fact-grounded fan match reports.
type GenerateEditorialArticleUseCase struct {
	repo    ports.ArticleRepository
	synth   ports.EditorialSynthesizer
	tactics ports.TacticsProvider
	logger  *slog.Logger
}

// NewGenerateEditorialArticleUseCase instantiates the match report generation interactor.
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

// WithTacticsProvider attaches an ESPN tactics/summary provider for strict fact grounding.
func (uc *GenerateEditorialArticleUseCase) WithTacticsProvider(p ports.TacticsProvider) *GenerateEditorialArticleUseCase {
	uc.tactics = p
	return uc
}

func (uc *GenerateEditorialArticleUseCase) synthesizeValidArticle(
	ctx context.Context,
	target domain.Match,
	facts domain.MatchFactSheet,
) (*domain.EditorialArticle, error) {
	var lastErr error
	for attempt := 1; attempt <= maxSynthesisAttempts; attempt++ {
		candidate, synErr := uc.synth.SynthesizeMatchReport(ctx, target, facts)
		if synErr != nil {
			lastErr = fmt.Errorf("synthesize match report: %w", synErr)
			continue
		}
		if vErr := candidate.Validate(minEditorialWordCount); vErr != nil {
			lastErr = fmt.Errorf("editorial quality gate rejected article %q: %w", candidate.Slug, vErr)
			continue
		}
		if fErr := facts.ValidateAgainstFacts(candidate); fErr != nil {
			lastErr = fmt.Errorf("editorial fact check rejected article %q: %w", candidate.Slug, fErr)
			continue
		}
		return candidate, nil
	}
	return nil, lastErr
}

// Execute checks cooldowns, finds an uncovered match with verified ESPN facts, validates, and publishes.
func (uc *GenerateEditorialArticleUseCase) Execute(ctx context.Context, now time.Time) (bool, error) {
	lastAt, err := uc.repo.LastGeneratedArticleTime(ctx)
	if err != nil {
		return false, fmt.Errorf("check editorial cooldown: %w", err)
	}
	if !lastAt.IsZero() && now.Sub(lastAt) < defaultEditorialCooldown {
		return false, nil
	}
	target, facts, err := uc.pickGroundedCandidate(ctx, now)
	if err != nil || target == nil {
		return false, err
	}
	article, err := uc.synthesizeValidArticle(ctx, *target, facts)
	if err != nil {
		return false, err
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

func (uc *GenerateEditorialArticleUseCase) pickGroundedCandidate(
	ctx context.Context,
	now time.Time,
) (*domain.Match, domain.MatchFactSheet, error) {
	if uc.tactics == nil {
		return nil, domain.MatchFactSheet{}, fmt.Errorf("tactics provider is required to prevent hallucinated match reports")
	}
	matches, err := uc.repo.GetRecentHighProfileMatches(ctx, 12)
	if err != nil {
		return nil, domain.MatchFactSheet{}, fmt.Errorf("fetch candidate matches: %w", err)
	}
	for _, m := range matches {
		slug := domain.BuildEditorialSlug(m)
		exists, err := uc.repo.ArticleSlugExists(ctx, slug)
		if err != nil {
			return nil, domain.MatchFactSheet{}, err
		}
		if exists {
			continue
		}
		raw, err := uc.tactics.FetchRawTactics(ctx, m.ID, m.CompetitionID, "", false, &m)
		if err != nil || raw == nil {
			uc.logger.Info("[EDITORIAL_SKIP_NO_FACTS]", slog.Int64("match_id", m.ID), slog.String("match", m.HomeTeamName+" vs "+m.AwayTeamName))
			continue
		}
		facts := domain.BuildMatchFactSheet(m, domain.BuildMatchTactics(*raw, now))
		facts.EnrichWithContext(raw.Context)
		if !facts.IsGrounded() {
			uc.logger.Info("[EDITORIAL_SKIP_UNGROUNDED]", slog.Int64("match_id", m.ID), slog.String("match", m.HomeTeamName+" vs "+m.AwayTeamName))
			continue
		}
		candidate := m
		return &candidate, facts, nil
	}
	return nil, domain.MatchFactSheet{}, nil
}
