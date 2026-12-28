package usecases

import (
	"context"
	"errors"
	"log/slog"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// catalogWindow is how long after kickoff an official highlight may be published.
const catalogWindow = 14 * 24 * time.Hour

type videoCatalog interface {
	CatalogVideos(ctx context.Context, channelIDs []string, from, to time.Time) ([]domain.VideoCandidate, error)
}

type candidateFilter interface {
	FilterCandidates(videos []domain.VideoCandidate, match domain.Match) []domain.VideoCandidate
}

// CatalogCandidates returns cataloged official videos whose title names both teams of the match.
func (uc *FindHighlightUseCase) CatalogCandidates(
	ctx context.Context,
	match domain.Match,
	channels []string,
) []domain.VideoCandidate {
	catalog, hasCatalog := uc.matchRepo.(videoCatalog)
	filter, hasFilter := uc.discovery.(candidateFilter)
	if !hasCatalog || !hasFilter || len(channels) == 0 || match.UTCDate.IsZero() {
		return nil
	}
	videos, err := catalog.CatalogVideos(ctx, channels, match.UTCDate, match.UTCDate.Add(catalogWindow))
	if err != nil {
		uc.logger.Warn("[CATALOG_WARN]", slog.Int64("match_id", match.ID), slog.String("err", err.Error()))
		return nil
	}
	both := make([]domain.VideoCandidate, 0, 8)
	for _, v := range videos {
		if namesMatch(v, match) {
			both = append(both, v)
		}
	}
	return filter.FilterCandidates(both, match)
}

// clubChannelWindow limits opponent-only titles to the days right after the match.
const clubChannelWindow = 72 * time.Hour

// namesMatch requires both teams in the title. A club's own channel may name only the opponent.
func namesMatch(v domain.VideoCandidate, match domain.Match) bool {
	home := domain.TeamMatchesTitle(v.Title, match.HomeTeamName)
	away := domain.TeamMatchesTitle(v.Title, match.AwayTeamName)
	if home && away {
		return true
	}
	if v.PublishedAt == nil || v.PublishedAt.Sub(match.UTCDate) > clubChannelWindow {
		return false
	}
	return (away && domain.TeamMatchesTitle(v.ChannelHandle, match.HomeTeamName)) ||
		(home && domain.TeamMatchesTitle(v.ChannelHandle, match.AwayTeamName))
}

// catalogSuffices reports whether already-proven cataloged videos reach the worldwide target, so no remote search runs.
// Candidates that still need a Gemini verdict are excluded so an ambiguous upload never suppresses discovery.
func (uc *FindHighlightUseCase) catalogSuffices(
	ctx context.Context,
	match domain.Match,
	cataloged []domain.VideoCandidate,
) (bool, error) {
	if len(cataloged) == 0 {
		return false, nil
	}
	enriched, err := uc.discovery.EnrichCandidateDetails(ctx, cataloged)
	if err != nil {
		return false, err
	}
	return catalogCoversWorldwide(match, enriched), nil
}

func catalogCoversWorldwide(match domain.Match, enriched []domain.VideoCandidate) bool {
	proven := make([]domain.VideoCandidate, 0, len(enriched))
	for _, c := range enriched {
		if !domain.NeedsVerdict(match, c) {
			proven = append(proven, c)
		}
	}
	pair, ok := domain.BestPair(EligibleCandidates(match, proven, "PRIMARY"))
	return ok && pair.CoveragePct >= 99.0
}

// gatherCandidates reads the catalog first and only asks YouTube when it cannot reach the worldwide target.
func (uc *FindHighlightUseCase) gatherCandidates(
	ctx context.Context,
	match domain.Match,
	channels []string,
	tiers map[string]int,
	start time.Time,
	forceFull bool,
) ([]domain.VideoCandidate, error) {
	cataloged := uc.CatalogCandidates(ctx, match, channels)
	suffices, err := uc.catalogSuffices(ctx, match, cataloged)
	if errors.Is(err, domain.ErrQuotaExhausted) {
		return nil, err
	}
	if suffices {
		return cataloged, nil
	}
	var remote []domain.VideoCandidate
	if forceFull {
		remote, err = uc.discovery.DiscoverCandidates(ctx, match, channels)
	} else {
		remote, err = uc.discoverWithMode(ctx, match, channels, tiers, start)
	}
	if err != nil {
		if errors.Is(err, domain.ErrQuotaExhausted) {
			return nil, err
		}
		if len(cataloged) > 0 {
			return cataloged, nil
		}
		return nil, err
	}
	return mergeCandidates(cataloged, remote), nil
}

func mergeCandidates(first, second []domain.VideoCandidate) []domain.VideoCandidate {
	seen := make(map[string]struct{}, len(first))
	out := append([]domain.VideoCandidate(nil), first...)
	for _, v := range first {
		seen[v.VideoID] = struct{}{}
	}
	for _, v := range second {
		if _, ok := seen[v.VideoID]; !ok {
			out = append(out, v)
		}
	}
	return out
}
