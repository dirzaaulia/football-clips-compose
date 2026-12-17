package main

import (
	"context"
	"sync"

	"github.com/dirzaaulia/footballclips/core-go/adapters/youtube"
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
