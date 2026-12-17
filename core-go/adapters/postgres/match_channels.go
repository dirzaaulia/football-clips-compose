package postgres

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// matchAssignments selects the registry rows that apply to one match: its competition and both clubs, for the
// match's season. $1 competition, $2 season, $3/$4 team ids, $5/$6 team names.
const matchAssignments = `
	FROM channel_assignments a
	JOIN official_channels c ON c.channel_id = a.channel_id AND c.status = 'active'
	WHERE a.season_from <= COALESCE(NULLIF($2::int, 0), public.active_season())
	  AND (a.season_to IS NULL OR a.season_to >= COALESCE(NULLIF($2::int, 0), public.active_season()))
	  AND ((a.scope = 'competition' AND a.scope_id = $1)
	    OR (a.scope = 'club' AND a.scope_id IN (
	        SELECT id::text FROM supported_clubs
	        WHERE is_active AND (team_id = $3 OR team_id = $4
	            OR LOWER(name) IN (LOWER($5), LOWER($6))
	            OR LOWER($5) = ANY(aliases) OR LOWER($6) = ANY(aliases)))))`

func matchArgs(m domain.Match) []any {
	return []any{m.CompetitionID, m.Season, m.HomeTeamID, m.AwayTeamID, m.HomeTeamName, m.AwayTeamName}
}

// GetMatchChannels returns official YouTube channel IDs ordered: league, clubs, then broadcasters.
func (r *Repository) GetMatchChannels(ctx context.Context, match domain.Match) ([]string, error) {
	rows, err := r.pool.Query(ctx, `SELECT a.channel_id`+matchAssignments+`
		GROUP BY a.channel_id
		ORDER BY MIN(a.tier), MIN(CASE a.scope WHEN 'competition' THEN 0 ELSE 1 END), MIN(a.priority), a.channel_id`,
		matchArgs(match)...)
	if err != nil {
		return nil, fmt.Errorf("query match channels: %w", err)
	}
	defer rows.Close()
	var channels []string
	for rows.Next() {
		var cid string
		if err := rows.Scan(&cid); err != nil {
			return nil, fmt.Errorf("scan match channel: %w", err)
		}
		channels = append(channels, cid)
	}
	return channels, rows.Err()
}

// GetMatchChannelTiers returns Tier 1 (league/club) vs Tier 2 (broadcaster) for a match.
func (r *Repository) GetMatchChannelTiers(ctx context.Context, match domain.Match) (map[string]int, error) {
	return r.queryChannelTiers(ctx, `SELECT a.channel_id, MIN(a.tier)`+matchAssignments+` GROUP BY a.channel_id`,
		matchArgs(match)...)
}

// GetAllOfficialChannelIDs returns the whitelist of every channel assigned in the active season.
func (r *Repository) GetAllOfficialChannelIDs(ctx context.Context) (map[string]int, error) {
	return r.queryChannelTiers(ctx, `
		SELECT a.channel_id, MIN(a.tier)
		FROM channel_assignments a
		JOIN official_channels c ON c.channel_id = a.channel_id AND c.status = 'active'
		WHERE a.season_from <= public.active_season() AND (a.season_to IS NULL OR a.season_to >= public.active_season())
		GROUP BY a.channel_id`)
}

func (r *Repository) queryChannelTiers(ctx context.Context, sql string, args ...any) (map[string]int, error) {
	rows, err := r.pool.Query(ctx, sql, args...)
	if err != nil {
		return nil, fmt.Errorf("query channel tiers: %w", err)
	}
	defer rows.Close()
	tiers := map[string]int{}
	for rows.Next() {
		var cid string
		var tier int
		if err := rows.Scan(&cid, &tier); err != nil {
			return nil, fmt.Errorf("scan channel tier: %w", err)
		}
		tiers[cid] = tier
	}
	return tiers, rows.Err()
}

// GetMatchChannelAllowedCountries returns the known regional rights of broadcasters for a match's competition.
func (r *Repository) GetMatchChannelAllowedCountries(ctx context.Context, match domain.Match) (map[string][]string, error) {
	if match.CompetitionID == "" {
		return nil, nil
	}
	rows, err := r.pool.Query(ctx, `SELECT a.channel_id, a.allowed_countries::text`+matchAssignments+`
		AND jsonb_array_length(a.allowed_countries) > 0`, matchArgs(match)...)
	if err != nil {
		return nil, fmt.Errorf("query broadcaster countries: %w", err)
	}
	defer rows.Close()
	out := make(map[string][]string)
	for rows.Next() {
		var cid, raw string
		if err := rows.Scan(&cid, &raw); err != nil {
			return nil, fmt.Errorf("scan broadcaster countries: %w", err)
		}
		var countries []string
		if err := json.Unmarshal([]byte(raw), &countries); err == nil && len(countries) > 0 {
			out[cid] = countries
		}
	}
	return out, rows.Err()
}
