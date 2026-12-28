package usecases

import (
	"context"
	"fmt"
	"log/slog"
	"sync"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
	"golang.org/x/sync/singleflight"
)

type cachedTacticsEntry struct {
	tactics   *domain.MatchTactics
	expiresAt time.Time
}

// VenueEnricher optionally appends CC0 stadium metadata (capacity, city, year built).
type VenueEnricher interface {
	LookupVenue(ctx context.Context, venueName string) *domain.VenueInfo
}

// GetMatchTacticsUseCase computes unified optical-free tactical analytics for any match.
type GetMatchTacticsUseCase struct {
	lookup   ports.MatchLookup
	provider ports.TacticsProvider
	briefGen ports.TacticalBriefGenerator
	venue    VenueEnricher
	logger   *slog.Logger
	sf       singleflight.Group
	cacheMu  sync.RWMutex
	cache    map[int64]cachedTacticsEntry
}

// WithVenueEnricher attaches an optional fail-open CC0 venue metadata enricher.
func (uc *GetMatchTacticsUseCase) WithVenueEnricher(v VenueEnricher) *GetMatchTacticsUseCase {
	uc.venue = v
	return uc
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
		cache:    make(map[int64]cachedTacticsEntry),
	}
}

// Execute computes full MatchTactics (including AI brief) with singleflight and TTL cache.
func (uc *GetMatchTacticsUseCase) Execute(
	ctx context.Context,
	matchID int64,
	compCodeHint string,
	compSlugHint string,
) (*domain.MatchTactics, error) {
	if matchID <= 0 || uc.provider == nil {
		return nil, fmt.Errorf("invalid match tactical request")
	}
	if hit := uc.getCached(matchID); hit != nil {
		return hit, nil
	}
	val, err, _ := uc.sf.Do(fmt.Sprintf("%d", matchID), func() (any, error) {
		if hit := uc.getCached(matchID); hit != nil {
			return hit, nil
		}
		sfCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 25*time.Second)
		defer cancel()
		return uc.computeAndCache(sfCtx, matchID, compCodeHint, compSlugHint)
	})
	if err != nil {
		return nil, err
	}
	out, ok := val.(*domain.MatchTactics)
	if !ok {
		return nil, fmt.Errorf("unexpected tactics result type")
	}
	return out, nil
}

func (uc *GetMatchTacticsUseCase) enrichVenue(ctx context.Context, venue *domain.VenueInfo) {
	if uc.venue == nil || venue == nil || venue.Name == "" {
		return
	}
	extra := uc.venue.LookupVenue(ctx, venue.Name)
	if extra == nil {
		return
	}
	if venue.City == "" {
		venue.City = extra.City
	}
	if venue.Country == "" {
		venue.Country = extra.Country
	}
	if venue.Capacity == 0 {
		venue.Capacity = extra.Capacity
	}
	if venue.YearBuilt == 0 {
		venue.YearBuilt = extra.YearBuilt
	}
	if extra.Source != "" {
		venue.Source = "ESPN + " + extra.Source
	}
}

func (uc *GetMatchTacticsUseCase) computeAndCache(
	ctx context.Context,
	matchID int64,
	compCodeHint, compSlugHint string,
) (*domain.MatchTactics, error) {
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
	uc.enrichVenue(ctx, tactics.Venue)
	if uc.briefGen != nil && tactics.DataTier != domain.Tier3Basic {
		if brief, err := uc.briefGen.SynthesizeTacticalBrief(ctx, tactics); err == nil && brief != nil {
			tactics.AiTacticalBrief = *brief
		} else if err != nil {
			uc.logger.Debug("[TACTICS] Grounded deterministic fallback active", slog.Int64("match_id", matchID), slog.String("err", err.Error()))
		}
	}
	uc.putCached(matchID, &tactics, ttlForTacticsStatus(tactics.Status, isLive))
	return &tactics, nil
}

func (uc *GetMatchTacticsUseCase) getCached(matchID int64) *domain.MatchTactics {
	uc.cacheMu.RLock()
	defer uc.cacheMu.RUnlock()
	ent, ok := uc.cache[matchID]
	if !ok || time.Now().UTC().After(ent.expiresAt) {
		return nil
	}
	return ent.tactics
}

func (uc *GetMatchTacticsUseCase) putCached(matchID int64, tactics *domain.MatchTactics, ttl time.Duration) {
	uc.cacheMu.Lock()
	defer uc.cacheMu.Unlock()
	if len(uc.cache) >= 256 {
		now := time.Now().UTC()
		for k, v := range uc.cache {
			if now.After(v.expiresAt) || len(uc.cache) >= 256 {
				delete(uc.cache, k)
				if len(uc.cache) < 200 {
					break
				}
			}
		}
	}
	uc.cache[matchID] = cachedTacticsEntry{tactics: tactics, expiresAt: time.Now().UTC().Add(ttl)}
}

func ttlForTacticsStatus(status string, isLive bool) time.Duration {
	if isLive || status == "IN_PLAY" || status == "LIVE" || status == "PAUSED" {
		return 30 * time.Second
	}
	if status == "SCHEDULED" || status == "TIMED" {
		return 5 * time.Minute
	}
	return 24 * time.Hour
}
