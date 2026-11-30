package ports

import "context"

// ShortsProbe abstracts outbound YouTube Shorts format and embeddability HTTP checks.
type ShortsProbe interface {
	IsShortForm(ctx context.Context, videoID, title string) bool
	IsEmbeddableOEmbed(ctx context.Context, videoID string) bool
	IsEmbedPagePlayable(ctx context.Context, videoID string) bool
}

// CachePurger invalidates edge cache entries after live/highlight updates.
type CachePurger interface {
	PurgeMatchesCache(ctx context.Context)
}
