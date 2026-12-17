package domain

import (
	"math"
	"os"
	"strconv"
	"strings"
	"sync/atomic"
	"time"
)

const archiveCutoffSeason = 2026

var configuredSeason atomic.Int32

// SetActiveSeason pins the active season loaded from public.app_config (single source of truth shared with SQL).
func SetActiveSeason(season int) {
	if season >= archiveCutoffSeason && season <= math.MaxInt32 {
		configuredSeason.Store(int32(season))
	}
}

// IsArchiveSeason reports whether a match season belongs to the immutable archive (before the active season).
func IsArchiveSeason(season int) bool {
	return season < ActiveSeason(time.Now().UTC())
}

// ActiveSeason returns the season loaded from the database, else ACTIVE_SEASON, else the calendar year (>= 2026).
func ActiveSeason(now time.Time) int {
	if v := int(configuredSeason.Load()); v > 0 {
		return v
	}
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
