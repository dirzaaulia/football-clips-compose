package main

import (
	"context"
	"sync"

	"github.com/dirzaaulia/footballclips/core-go/adapters/youtube"
	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func probeEmbedAvailability(ctx context.Context, liveMap map[string]liveVideoMeta) {
	probe := youtube.NewShortsProbe()
	var mu sync.Mutex
	sem := make(chan struct{}, 6)
	var wg sync.WaitGroup
	for vid, meta := range liveMap {
		if !meta.Embeddable {
			continue
		}
		wg.Add(1)
		go func(id string, m liveVideoMeta) {
			defer wg.Done()
			select {
			case sem <- struct{}{}:
				defer func() { <-sem }()
			case <-ctx.Done():
				return
			}
			if !probe.IsEmbedPagePlayable(ctx, id) {
				m.Embeddable = false
				mu.Lock()
				liveMap[id] = m
				mu.Unlock()
			}
		}(vid, meta)
	}
	wg.Wait()
}

func (r *auditRunner) loadCompetitionBroadcasterCountries(ctx context.Context, rows []auditMatchRow) map[string]map[string][]string {
	out := make(map[string]map[string][]string)
	if r.repo == nil {
		return out
	}
	for _, row := range rows {
		comp := row.Match.CompetitionID
		if comp == "" {
			continue
		}
		if _, exists := out[comp]; exists {
			continue
		}
		m, err := r.repo.GetMatchChannelAllowedCountries(ctx, row.Match)
		if err != nil || len(m) == 0 {
			out[comp] = nil
			continue
		}
		out[comp] = m
	}
	return out
}

func applyBroadcasterFallbackToRow(m domain.Match, liveMap map[string]liveVideoMeta, compAllowed map[string]map[string][]string) {
	byCh := compAllowed[m.CompetitionID]
	if len(byCh) == 0 {
		return
	}
	applyBroadcasterFallbackToID(m.HighlightVideoID, liveMap, byCh)
	applyBroadcasterFallbackToID(m.BackupHighlightVideoID, liveMap, byCh)
}

func applyBroadcasterFallbackToID(vid *string, liveMap map[string]liveVideoMeta, byCh map[string][]string) {
	if vid == nil || *vid == "" {
		return
	}
	meta, ok := liveMap[*vid]
	if !ok || len(meta.Allowed) > 0 || len(meta.Blocked) > 0 {
		return
	}
	if countries := byCh[meta.ChannelID]; len(countries) > 0 {
		meta.Allowed = countries
		meta.WatchabilityPct = domain.CalculateWorldwideWatchability(&domain.RegionInfo{Allowed: countries})
		liveMap[*vid] = meta
	}
}
