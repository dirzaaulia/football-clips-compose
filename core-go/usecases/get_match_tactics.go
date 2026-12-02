package usecases

import (
	"context"
	"fmt"
	"log/slog"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

// GetMatchTacticsUseCase computes unified optical-free tactical analytics for any match.
type GetMatchTacticsUseCase struct {
	lookup   ports.MatchLookup
	provider ports.TacticsProvider
	briefGen ports.TacticalBriefGenerator
	logger   *slog.Logger
}

// NewGetMatchTacticsUseCase constructs the match tactical synthesis interactor.
func NewGetMatchTacticsUseCase(
	lookup ports.MatchLookup,
	provider ports.TacticsProvider,
	briefGen ports.TacticalBriefGenerator,
	logger *slog.Logger,
) *GetMatchTacticsUseCase {
	if logger == nil {
		logger = slog.Default()
	}
	return &GetMatchTacticsUseCase{
		lookup:   lookup,
		provider: provider,
		briefGen: briefGen,
		logger:   logger,
	}
}

// Execute computes full MatchTactics for matchID with optional competition code/slug hints.
func (uc *GetMatchTacticsUseCase) Execute(
	ctx context.Context,
	matchID int64,
	compCodeHint string,
	compSlugHint string,
) (*domain.MatchTactics, error) {
	if matchID <= 0 || uc.provider == nil {
		return nil, fmt.Errorf("invalid match tactical request")
	}
	var matchMeta *domain.Match
	compCode := compCodeHint
	isLive := false
	if uc.lookup != nil {
		if m, err := uc.lookup.GetMatchByID(ctx, matchID); err == nil && m != nil {
			matchMeta = m
			if compCode == "" {
				compCode = m.CompetitionID
			}
			isLive = m.Status == "IN_PLAY" || m.Status == "LIVE" || m.Status == "PAUSED"
		}
	}
	if compCode == "" {
		compCode = "PL"
	}

	raw, err := uc.provider.FetchRawTactics(ctx, matchID, compCode, compSlugHint, isLive, matchMeta)
	if err != nil {
		return nil, fmt.Errorf("load raw tactics for %d: %w", matchID, err)
	}
	tactics := domain.BuildMatchTactics(*raw, time.Now().UTC())
	if uc.briefGen != nil && tactics.DataTier != domain.Tier3Basic {
		if brief, err := uc.briefGen.SynthesizeTacticalBrief(ctx, tactics); err == nil && brief != nil {
			tactics.AiTacticalBrief = *brief
		} else if err != nil {
			uc.logger.Debug("[TACTICS] Grounded deterministic fallback active", slog.Int64("match_id", matchID), slog.String("err", err.Error()))
		}
	}
	return &tactics, nil
}
