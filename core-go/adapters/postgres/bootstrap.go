package postgres

import (
	"context"
	"log/slog"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/jackc/pgx/v5/pgxpool"
)

// loadActiveSeason pins the active season from public.app_config so Go and SQL (public.active_season())
// share one source of truth; falls back to ACTIVE_SEASON / calendar year when the row is unavailable.
func loadActiveSeason(ctx context.Context, pool *pgxpool.Pool) {
	var season int
	if err := pool.QueryRow(ctx, `SELECT public.active_season()`).Scan(&season); err != nil {
		slog.Warn("[ACTIVE_SEASON] using fallback", slog.String("err", err.Error()))
		return
	}
	domain.SetActiveSeason(season)
}

// loadClubAliases registers supported_clubs short names as title aliases so highlight titles that use a
// club's short or common name still match the ESPN team name (single data-driven alias source).
func loadClubAliases(ctx context.Context, pool *pgxpool.Pool) {
	rows, err := pool.Query(ctx, `SELECT name, short_name FROM supported_clubs WHERE short_name IS NOT NULL AND short_name <> ''`)
	if err != nil {
		slog.Warn("[CLUB_ALIASES] unavailable", slog.String("err", err.Error()))
		return
	}
	defer rows.Close()
	for rows.Next() {
		var name, short string
		if rows.Scan(&name, &short) == nil && len(short) >= 3 {
			domain.RegisterTeamAliases(name, short)
			domain.RegisterTeamAliases(short, name)
		}
	}
}
