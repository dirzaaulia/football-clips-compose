package postgres

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// GetMatchChannels returns official YouTube channel IDs ordered: League -> Clubs -> Broadcasters.
func (r *Repository) GetMatchChannels(ctx context.Context, match domain.Match) ([]string, error) {
	var channels []string
	seen := make(map[string]struct{})
	addChannel := func(cid string) {
		if cid != "" {
			if _, exists := seen[cid]; !exists {
				seen[cid] = struct{}{}
				channels = append(channels, cid)
			}
		}
	}

	r.collectCompetitionChannels(ctx, match.CompetitionID, addChannel)
	if err := r.collectClubChannels(ctx, match, addChannel); err != nil {
		return nil, err
	}
	if err := r.collectBroadcasterChannels(ctx, match.CompetitionID, addChannel); err != nil {
		return nil, err
	}
	return channels, nil
}

// GetMatchChannelTiers returns Tier 1 (League/Club) vs Tier 2 (Broadcaster) map for a match.
func (r *Repository) GetMatchChannelTiers(ctx context.Context, match domain.Match) (map[string]int, error) {
	tiers := make(map[string]int)
	r.collectCompetitionChannels(ctx, match.CompetitionID, func(cid string) {
		if cid != "" {
			tiers[cid] = 1
		}
	})
	if err := r.collectClubChannels(ctx, match, func(cid string) {
		if cid != "" {
			tiers[cid] = 1
		}
	}); err != nil {
		return nil, err
	}
	if err := r.collectBroadcasterChannels(ctx, match.CompetitionID, func(cid string) {
		if cid != "" {
			if _, exists := tiers[cid]; !exists {
				tiers[cid] = 2
			}
		}
	}); err != nil {
		return nil, err
	}
	return tiers, nil
}

// GetAllOfficialChannelIDs returns a global whitelist map of all active official licensed channels
// across competitions (Tier 1), supported_clubs (Tier 1), and broadcasters (Tier 2).
func (r *Repository) GetAllOfficialChannelIDs(ctx context.Context) (map[string]int, error) {
	whitelist := make(map[string]int, 700)

	cRows, err := r.pool.Query(ctx, `
		SELECT youtube_channel_id FROM competitions WHERE youtube_channel_id IS NOT NULL AND youtube_channel_id != ''
		UNION
		SELECT unnest(backup_channel_ids) FROM competitions WHERE backup_channel_ids IS NOT NULL
		UNION
		SELECT youtube_channel_id FROM supported_clubs WHERE youtube_channel_id IS NOT NULL AND youtube_channel_id != '' AND is_active = true`)
	if err != nil {
		return nil, err
	}
	defer cRows.Close()
	for cRows.Next() {
		var cid string
		if cRows.Scan(&cid) == nil && cid != "" {
			whitelist[cid] = 1
		}
	}

	bRows, err := r.pool.Query(ctx, `
		SELECT channel_id FROM broadcasters WHERE channel_id IS NOT NULL AND channel_id != '' AND LOWER(status) = 'active'`)
	if err == nil {
		defer bRows.Close()
		for bRows.Next() {
			var cid string
			if bRows.Scan(&cid) == nil && cid != "" {
				if _, exists := whitelist[cid]; !exists {
					whitelist[cid] = 2
				}
			}
		}
	}
	return whitelist, nil
}

func (r *Repository) collectCompetitionChannels(ctx context.Context, compID string, emit func(string)) {
	if compID == "" {
		return
	}
	var primaryCID string
	var backupCIDs []string
	err := r.pool.QueryRow(
		ctx,
		`SELECT COALESCE(youtube_channel_id, ''), COALESCE(backup_channel_ids, '{}') FROM competitions WHERE id = $1`,
		compID,
	).Scan(&primaryCID, &backupCIDs)
	if err == nil {
		emit(primaryCID)
		for _, bcid := range backupCIDs {
			emit(bcid)
		}
	}
}

func (r *Repository) collectClubChannels(ctx context.Context, match domain.Match, emit func(string)) error {
	rows, err := r.pool.Query(ctx, `
		SELECT DISTINCT youtube_channel_id
		FROM supported_clubs
		WHERE (
		    ($1::bigint IS NOT NULL AND team_id = $1)
		    OR ($2::bigint IS NOT NULL AND team_id = $2)
		    OR LOWER(name) IN (LOWER($3), LOWER($4))
		    OR LOWER($3) = ANY(aliases)
		    OR LOWER($4) = ANY(aliases)
		)
		  AND youtube_channel_id IS NOT NULL
		  AND youtube_channel_id != ''
		  AND is_active = true`,
		match.HomeTeamID, match.AwayTeamID, match.HomeTeamName, match.AwayTeamName,
	)
	if err != nil {
		return fmt.Errorf("query club channels: %w", err)
	}
	defer rows.Close()
	for rows.Next() {
		var cid string
		if err := rows.Scan(&cid); err != nil {
			return fmt.Errorf("scan club channel: %w", err)
		}
		emit(cid)
	}
	if err := rows.Err(); err != nil {
		return fmt.Errorf("iterate club channels: %w", err)
	}
	return nil
}

func (r *Repository) collectBroadcasterChannels(ctx context.Context, compID string, emit func(string)) error {
	if compID == "" {
		return nil
	}
	rows, err := r.pool.Query(
		ctx,
		`SELECT DISTINCT channel_id FROM broadcasters WHERE competitions ? $1 AND channel_id IS NOT NULL AND channel_id != '' AND LOWER(status) = 'active'`,
		compID,
	)
	if err != nil {
		return fmt.Errorf("query broadcaster channels: %w", err)
	}
	defer rows.Close()
	for rows.Next() {
		var cid string
		if err := rows.Scan(&cid); err != nil {
			return fmt.Errorf("scan broadcaster channel: %w", err)
		}
		emit(cid)
	}
	if err := rows.Err(); err != nil {
		return fmt.Errorf("iterate broadcaster channels: %w", err)
	}
	return nil
}

// GetMatchChannelAllowedCountries returns known allowed_countries for regional broadcasters.
func (r *Repository) GetMatchChannelAllowedCountries(ctx context.Context, match domain.Match) (map[string][]string, error) {
	if match.CompetitionID == "" {
		return nil, nil
	}
	rows, err := r.pool.Query(
		ctx,
		`SELECT channel_id, allowed_countries::text
		 FROM broadcasters
		 WHERE competitions ? $1
		   AND channel_id IS NOT NULL AND channel_id != ''
		   AND LOWER(status) = 'active'
		   AND allowed_countries IS NOT NULL
		   AND jsonb_typeof(allowed_countries) = 'array'
		   AND jsonb_array_length(allowed_countries) > 0`,
		match.CompetitionID,
	)
	if err != nil {
		return nil, fmt.Errorf("query broadcaster countries: %w", err)
	}
	defer rows.Close()
	out := make(map[string][]string)
	for rows.Next() {
		var cid, rawJSON string
		if err := rows.Scan(&cid, &rawJSON); err == nil && cid != "" && rawJSON != "" {
			var countries []string
			if json.Unmarshal([]byte(rawJSON), &countries) == nil && len(countries) > 0 {
				out[cid] = countries
			}
		}
	}
	return out, rows.Err()
}
