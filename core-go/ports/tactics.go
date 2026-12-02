package ports

import (
	"context"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// TacticsProvider fetches raw upstream summary + play-by-play telemetry for tactical synthesis.
type TacticsProvider interface {
	FetchRawTactics(
		ctx context.Context,
		matchID int64,
		compCode string,
		compSlug string,
		isLive bool,
		meta *domain.Match,
	) (*domain.RawTacticsInput, error)
}

// TacticalBriefGenerator synthesizes grounded AI tactical briefs strictly from computed match metrics.
type TacticalBriefGenerator interface {
	SynthesizeTacticalBrief(ctx context.Context, tactics domain.MatchTactics) (*domain.AiTacticalBrief, error)
}

// MatchLookup looks up persisted match metadata without loading unused operational tables.
type MatchLookup interface {
	GetMatchByID(ctx context.Context, matchID int64) (*domain.Match, error)
}
