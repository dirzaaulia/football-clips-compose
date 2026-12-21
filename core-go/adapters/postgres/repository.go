package postgres

import (
	"context"
	"fmt"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Repository implements ports.MatchRepository and ports.TelemetryRepository using pgxpool.
type Repository struct {
	pool *pgxpool.Pool
}

var _ ports.MatchRepository = (*Repository)(nil)
var _ ports.TelemetryRepository = (*Repository)(nil)

// NewRepository initializes a PostgreSQL connection pool.
func NewRepository(ctx context.Context, dsn string) (*Repository, error) {
	config, err := pgxpool.ParseConfig(dsn)
	if err != nil {
		return nil, fmt.Errorf("parse dsn: %w", err)
	}
	config.MaxConns = 10
	config.MinConns = 2
	config.MaxConnLifetime = 30 * time.Minute

	pool, err := pgxpool.NewWithConfig(ctx, config)
	if err != nil {
		return nil, fmt.Errorf("connect db pool: %w", err)
	}
	if err := pool.Ping(ctx); err != nil {
		return nil, fmt.Errorf("ping db: %w", err)
	}
	loadActiveSeason(ctx, pool)
	loadClubAliases(ctx, pool)
	if err := loadRegistry(ctx, pool); err != nil {
		pool.Close()
		return nil, err
	}
	return &Repository{pool: pool}, nil
}

// Close closes the underlying pool.
func (r *Repository) Close() {
	if r.pool != nil {
		r.pool.Close()
	}
}

// GetMatchesForSync fetches matches within the given time window.
func (r *Repository) GetMatchesForSync(ctx context.Context, start, end time.Time) ([]domain.Match, error) {
	query := `
		SELECT id, competition_id, competition_name, utc_date, status,
		       home_team_name, away_team_name, home_score, away_score,
		       home_penalties, away_penalties, display_clock,
		       highlight_video_id, season, updated_at
		FROM matches
		WHERE utc_date >= $1 AND utc_date <= $2
		ORDER BY utc_date ASC`

	rows, err := r.pool.Query(ctx, query, start, end)
	if err != nil {
		return nil, fmt.Errorf("query matches for sync: %w", err)
	}
	defer rows.Close()

	var matches []domain.Match
	for rows.Next() {
		var m domain.Match
		err := rows.Scan(
			&m.ID, &m.CompetitionID, &m.CompetitionName, &m.UTCDate, &m.Status,
			&m.HomeTeamName, &m.AwayTeamName, &m.HomeScore, &m.AwayScore,
			&m.HomePenalties, &m.AwayPenalties, &m.DisplayClock,
			&m.HighlightVideoID, &m.Season, &m.UpdatedAt,
		)
		if err != nil {
			return nil, fmt.Errorf("scan match: %w", err)
		}
		matches = append(matches, m)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate sync matches: %w", err)
	}
	return matches, nil
}

// upsertMatchSQL inserts or updates a match. It never regresses a FINISHED match
// (status/score/clock), keeps known team names over TBD placeholders, and only
// touches rows with season >= public.active_season() so archive seasons stay immutable.
const upsertMatchSQL = `
		INSERT INTO matches (
			id, competition_id, competition_name, utc_date, status,
			matchday, home_team_id, home_team_name, home_team_crest,
			away_team_id, away_team_name, away_team_crest,
			home_score, away_score, home_penalties, away_penalties,
			season, display_clock, updated_at
		) VALUES (
			$1, $2, $3, $4, $5,
			$6, $7, $8, $9,
			$10, $11, $12,
			$13, $14, $15, $16,
			$17, $18, $19
		)
		ON CONFLICT (id) DO UPDATE SET
			utc_date = EXCLUDED.utc_date,
			status = CASE
				WHEN matches.status = 'FINISHED' AND (matches.home_score IS NOT NULL OR matches.away_score IS NOT NULL)
				     AND EXCLUDED.status IN ('IN_PLAY', 'PAUSED', 'TIMED', 'SCHEDULED') THEN matches.status
				ELSE EXCLUDED.status
			END,
			home_team_id = CASE WHEN EXCLUDED.home_team_name NOT ILIKE '%TBD%' THEN EXCLUDED.home_team_id ELSE matches.home_team_id END,
			home_team_name = CASE WHEN EXCLUDED.home_team_name NOT ILIKE '%TBD%' THEN EXCLUDED.home_team_name ELSE matches.home_team_name END,
			home_team_crest = CASE WHEN COALESCE(EXCLUDED.home_team_crest, '') <> '' THEN EXCLUDED.home_team_crest ELSE matches.home_team_crest END,
			away_team_id = CASE WHEN EXCLUDED.away_team_name NOT ILIKE '%TBD%' THEN EXCLUDED.away_team_id ELSE matches.away_team_id END,
			away_team_name = CASE WHEN EXCLUDED.away_team_name NOT ILIKE '%TBD%' THEN EXCLUDED.away_team_name ELSE matches.away_team_name END,
			away_team_crest = CASE WHEN COALESCE(EXCLUDED.away_team_crest, '') <> '' THEN EXCLUDED.away_team_crest ELSE matches.away_team_crest END,
			home_score = CASE
				WHEN matches.status = 'FINISHED' AND (matches.home_score IS NOT NULL OR matches.away_score IS NOT NULL)
				     AND EXCLUDED.status IN ('IN_PLAY', 'PAUSED', 'TIMED', 'SCHEDULED') THEN matches.home_score
				ELSE EXCLUDED.home_score
			END,
			away_score = CASE
				WHEN matches.status = 'FINISHED' AND (matches.home_score IS NOT NULL OR matches.away_score IS NOT NULL)
				     AND EXCLUDED.status IN ('IN_PLAY', 'PAUSED', 'TIMED', 'SCHEDULED') THEN matches.away_score
				ELSE EXCLUDED.away_score
			END,
			home_penalties = CASE
				WHEN matches.status = 'FINISHED' AND (matches.home_score IS NOT NULL OR matches.away_score IS NOT NULL)
				     AND EXCLUDED.status IN ('IN_PLAY', 'PAUSED', 'TIMED', 'SCHEDULED') THEN matches.home_penalties
				ELSE EXCLUDED.home_penalties
			END,
			away_penalties = CASE
				WHEN matches.status = 'FINISHED' AND (matches.home_score IS NOT NULL OR matches.away_score IS NOT NULL)
				     AND EXCLUDED.status IN ('IN_PLAY', 'PAUSED', 'TIMED', 'SCHEDULED') THEN matches.away_penalties
				ELSE EXCLUDED.away_penalties
			END,
			display_clock = CASE
				WHEN matches.status = 'FINISHED' AND (matches.home_score IS NOT NULL OR matches.away_score IS NOT NULL)
				     AND EXCLUDED.status IN ('IN_PLAY', 'PAUSED', 'TIMED', 'SCHEDULED') THEN matches.display_clock
				ELSE EXCLUDED.display_clock
			END,
			updated_at = EXCLUDED.updated_at
		WHERE matches.season >= public.active_season()`

// UpsertMatches batch upserts matches into the database using pgx.Batch.
func (r *Repository) UpsertMatches(ctx context.Context, matches []domain.Match) error {
	if len(matches) == 0 {
		return nil
	}
	batch := &pgx.Batch{}
	now := time.Now().UTC()
	for _, m := range matches {
		season := m.Season
		if season <= 0 {
			season = domain.ActiveSeason(m.UTCDate)
		}
		batch.Queue(upsertMatchSQL,
			m.ID, m.CompetitionID, m.CompetitionName, m.UTCDate, m.Status,
			m.Matchday, m.HomeTeamID, m.HomeTeamName, m.HomeTeamCrest,
			m.AwayTeamID, m.AwayTeamName, m.AwayTeamCrest,
			m.HomeScore, m.AwayScore, m.HomePenalties, m.AwayPenalties,
			season, m.DisplayClock, now,
		)
	}
	return r.execBatch(ctx, batch, "batch upsert match")
}

// GetActiveCompetitionIDs returns all active competition codes ordered by display_order.
func (r *Repository) GetActiveCompetitionIDs(ctx context.Context) ([]string, error) {
	query := `
		SELECT id
		FROM competitions
		WHERE is_active = true
		ORDER BY display_order ASC`

	rows, err := r.pool.Query(ctx, query)
	if err != nil {
		return nil, fmt.Errorf("query active competitions: %w", err)
	}
	defer rows.Close()

	var comps []string
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			return nil, fmt.Errorf("scan competition id: %w", err)
		}
		if id != "" {
			comps = append(comps, id)
		}
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate competition ids: %w", err)
	}
	return comps, nil
}

// AutoFinishStaleMatches transitions non-terminal matches older than cutoff past kickoff to FINISHED.
func (r *Repository) AutoFinishStaleMatches(ctx context.Context, cutoff time.Duration) (int64, error) {
	secs := int64(cutoff.Seconds())
	if secs <= 0 {
		secs = 10800
	}
	query := `
		UPDATE matches
		SET status = 'FINISHED', updated_at = NOW()
		WHERE status IN ('TIMED', 'IN_PLAY', 'PAUSED', 'SCHEDULED')
		  AND utc_date < NOW() - ($1 * INTERVAL '1 second')
		  AND season >= public.active_season()`
	tag, err := r.pool.Exec(ctx, query, secs)
	if err != nil {
		return 0, fmt.Errorf("auto-finish stale matches: %w", err)
	}
	return tag.RowsAffected(), nil
}

// GetStaleNonTerminalMatches returns stale non-terminal matches and recent finished ones with no score, for ESPN reconciliation.
func (r *Repository) GetStaleNonTerminalMatches(ctx context.Context, cutoff time.Duration) ([]domain.Match, error) {
	secs := max(int64(cutoff.Seconds()), 9000)
	query := `
		SELECT id, competition_id, competition_name, utc_date, status,
		       home_team_id, home_team_name, home_team_crest,
		       away_team_id, away_team_name, away_team_crest,
		       home_score, away_score, display_clock, season
		FROM matches
		WHERE ((status IN ('TIMED', 'IN_PLAY', 'PAUSED', 'SCHEDULED') AND utc_date < NOW() - ($1 * INTERVAL '1 second'))
		       OR (status = 'FINISHED' AND (home_score IS NULL OR away_score IS NULL)
		           AND utc_date > NOW() - INTERVAL '14 days'))
		  AND season >= public.active_season()
		ORDER BY utc_date ASC
		LIMIT 25`
	rows, err := r.pool.Query(ctx, query, secs)
	if err != nil {
		return nil, fmt.Errorf("query stale non-terminal matches: %w", err)
	}
	defer rows.Close()
	var results []domain.Match
	for rows.Next() {
		var m domain.Match
		if err := rows.Scan(
			&m.ID, &m.CompetitionID, &m.CompetitionName, &m.UTCDate, &m.Status,
			&m.HomeTeamID, &m.HomeTeamName, &m.HomeTeamCrest,
			&m.AwayTeamID, &m.AwayTeamName, &m.AwayTeamCrest,
			&m.HomeScore, &m.AwayScore, &m.DisplayClock, &m.Season,
		); err != nil {
			return nil, fmt.Errorf("scan stale match: %w", err)
		}
		results = append(results, m)
	}
	return results, rows.Err()
}
