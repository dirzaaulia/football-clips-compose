package domain

import (
	"os"
	"strconv"
	"strings"
	"time"
)

const archiveCutoffSeason = 2026

// IsArchiveSeason reports whether a match season belongs to the immutable archive (< 2026).
func IsArchiveSeason(season int) bool {
	return season < archiveCutoffSeason
}

// ActiveSeason returns the configured season year (ACTIVE_SEASON) or active calendar season >= 2026.
func ActiveSeason(now time.Time) int {
	if raw := strings.TrimSpace(os.Getenv("ACTIVE_SEASON")); raw != "" {
		if parsed, err := strconv.Atoi(raw); err == nil && parsed >= archiveCutoffSeason {
			return parsed
		}
	}
	yr := now.UTC().Year()
	if yr < archiveCutoffSeason {
		return archiveCutoffSeason
	}
	return yr
}
