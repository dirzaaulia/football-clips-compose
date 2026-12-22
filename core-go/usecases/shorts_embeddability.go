package usecases

import (
	"context"
	"fmt"
	"log/slog"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

const minShortHypeScore = 60

type detailsEnricher interface {
	HasAPIKey() bool
	EnrichCandidateDetails(ctx context.Context, candidates []domain.VideoCandidate) ([]domain.VideoCandidate, error)
}

type pendingShort struct {
	candidate domain.VideoCandidate
	target    channelTarget
	hype      int
	pub       time.Time
}

func (uc *IngestShortsUseCase) filterEmbeddableShorts(
	ctx context.Context,
	pending []pendingShort,
	now time.Time,
) []domain.FootballShort {
	if len(pending) == 0 {
		return nil
	}
	if uc.enricher != nil && uc.enricher.HasAPIKey() {
		enriched, err := uc.enrichWithAPI(ctx, pending)
		if err == nil {
			return uc.buildVerifiedShorts(ctx, pending, enriched, now)
		}
		uc.logger.Warn("[SHORTS_ENRICH_FALLBACK]", slog.String("err", err.Error()))
	}
	return uc.filterWithOEmbedFallback(ctx, pending, now)
}

func (uc *IngestShortsUseCase) enrichWithAPI(
	ctx context.Context,
	pending []pendingShort,
) ([]domain.VideoCandidate, error) {
	cands := make([]domain.VideoCandidate, len(pending))
	for i, p := range pending {
		c := p.candidate
		c.IsEmbeddable = false
		c.WatchabilityPct = 100.0
		cands[i] = c
	}
	return uc.enricher.EnrichCandidateDetails(ctx, cands)
}

func (uc *IngestShortsUseCase) buildVerifiedShorts(
	ctx context.Context,
	pending []pendingShort,
	enriched []domain.VideoCandidate,
	now time.Time,
) []domain.FootballShort {
	enrichedByID := indexCandidatesByID(enriched)
	var result []domain.FootballShort
	for _, p := range pending {
		c, ok := enrichedByID[p.candidate.VideoID]
		if !ok || !c.IsEmbeddable || c.WatchabilityPct < 50.0 || c.DurationSeconds > 180 {
			continue
		}
		if !uc.checkEmbedPagePlayable(ctx, c.VideoID) {
			continue
		}
		p.hype = calculateHypeScore(p.candidate.Title, p.target.Name, p.pub, c.ViewCount, c.LikeCount)
		if p.hype < minShortHypeScore {
			continue
		}
		dur := c.DurationSeconds
		if dur <= 0 {
			dur = 45
		}
		result = append(result, toFootballShort(p, dur, int(c.LikeCount), now))
	}
	return result
}

func indexCandidatesByID(cands []domain.VideoCandidate) map[string]domain.VideoCandidate {
	out := make(map[string]domain.VideoCandidate, len(cands))
	for _, c := range cands {
		if c.VideoID != "" {
			out[c.VideoID] = c
		}
	}
	return out
}

func (uc *IngestShortsUseCase) filterWithOEmbedFallback(
	ctx context.Context,
	pending []pendingShort,
	now time.Time,
) []domain.FootballShort {
	var result []domain.FootballShort
	for _, p := range pending {
		if p.hype < minShortHypeScore || !uc.checkEmbeddableOEmbed(ctx, p.candidate.VideoID) {
			continue
		}
		if !uc.checkEmbedPagePlayable(ctx, p.candidate.VideoID) {
			continue
		}
		result = append(result, toFootballShort(p, 45, 0, now))
	}
	return result
}

func (uc *IngestShortsUseCase) checkEmbeddableOEmbed(ctx context.Context, videoID string) bool {
	if uc.probe != nil {
		return uc.probe.IsEmbeddableOEmbed(ctx, videoID)
	}
	return false
}

type strictEmbedProbe interface {
	IsEmbedPagePlayableStrict(ctx context.Context, videoID string) bool
}

func (uc *IngestShortsUseCase) checkEmbedPagePlayable(ctx context.Context, videoID string) bool {
	if uc.embedPageChecker != nil {
		return uc.embedPageChecker(ctx, videoID)
	}
	if strict, ok := uc.probe.(strictEmbedProbe); ok {
		return strict.IsEmbedPagePlayableStrict(ctx, videoID)
	}
	if uc.probe != nil {
		return uc.probe.IsEmbedPagePlayable(ctx, videoID)
	}
	return false
}

func toFootballShort(p pendingShort, durationSeconds, likeCount int, now time.Time) domain.FootballShort {
	return domain.FootballShort{
		YouTubeVideoID:  p.candidate.VideoID,
		Title:           p.candidate.Title,
		ChannelID:       p.target.ChannelID,
		ChannelName:     p.target.Name,
		ClubID:          p.target.ClubID,
		Category:        classifyShortCategory(p.candidate.Title),
		ThumbnailURL:    fmt.Sprintf("https://img.youtube.com/vi/%s/hqdefault.jpg", p.candidate.VideoID),
		DurationSeconds: durationSeconds,
		LikeCount:       likeCount,
		HypeScore:       p.hype,
		Source:          "RSS",
		IsFeatured:      p.hype >= 85,
		PublishedAt:     p.pub,
		CreatedAt:       now,
	}
}
