package postgres

import (
	"context"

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

	if match.CompetitionID != "" {
		var primaryCID string
		var backupCIDs []string
		err := r.pool.QueryRow(
			ctx,
			`SELECT COALESCE(youtube_channel_id, ''), COALESCE(backup_channel_ids, '{}') FROM competitions WHERE id = $1`,
			match.CompetitionID,
		).Scan(&primaryCID, &backupCIDs)
		if err == nil {
			addChannel(primaryCID)
			for _, bcid := range backupCIDs {
				addChannel(bcid)
			}
		}
	}

	clubRows, err := r.pool.Query(ctx, `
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
	if err == nil {
		defer clubRows.Close()
		for clubRows.Next() {
			var cid string
			if clubRows.Scan(&cid) == nil {
				addChannel(cid)
			}
		}
	}

	if match.CompetitionID != "" {
		bRows, err := r.pool.Query(
			ctx,
			`SELECT DISTINCT channel_id FROM broadcasters WHERE competitions ? $1 AND channel_id IS NOT NULL AND channel_id != '' AND LOWER(status) = 'active'`,
			match.CompetitionID,
		)
		if err == nil {
			defer bRows.Close()
			for bRows.Next() {
				var cid string
				if bRows.Scan(&cid) == nil {
					addChannel(cid)
				}
			}
		}
	}

	return channels, nil
}

// GetMatchChannelTiers returns Tier 1 (League/Club) vs Tier 2 (Broadcaster) map for a match.
func (r *Repository) GetMatchChannelTiers(ctx context.Context, match domain.Match) (map[string]int, error) {
	tiers := make(map[string]int)
	if match.CompetitionID != "" {
		var primaryCID string
		var backupCIDs []string
		err := r.pool.QueryRow(
			ctx,
			`SELECT COALESCE(youtube_channel_id, ''), COALESCE(backup_channel_ids, '{}') FROM competitions WHERE id = $1`,
			match.CompetitionID,
		).Scan(&primaryCID, &backupCIDs)
		if err == nil {
			if primaryCID != "" {
				tiers[primaryCID] = 1
			}
			for _, bcid := range backupCIDs {
				if bcid != "" {
					tiers[bcid] = 1
				}
			}
		}
	}

	clubRows, err := r.pool.Query(ctx, `
		SELECT DISTINCT youtube_channel_id FROM supported_clubs
		WHERE (($1::bigint IS NOT NULL AND team_id = $1) OR ($2::bigint IS NOT NULL AND team_id = $2)
		       OR LOWER(name) IN (LOWER($3), LOWER($4)) OR LOWER($3) = ANY(aliases) OR LOWER($4) = ANY(aliases))
		  AND youtube_channel_id IS NOT NULL AND youtube_channel_id != '' AND is_active = true`,
		match.HomeTeamID, match.AwayTeamID, match.HomeTeamName, match.AwayTeamName,
	)
	if err == nil {
		defer clubRows.Close()
		for clubRows.Next() {
			var cid string
			if clubRows.Scan(&cid) == nil && cid != "" {
				tiers[cid] = 1
			}
		}
	}

	if match.CompetitionID != "" {
		bRows, err := r.pool.Query(
			ctx,
			`SELECT DISTINCT channel_id FROM broadcasters WHERE competitions ? $1 AND channel_id IS NOT NULL AND channel_id != '' AND LOWER(status) = 'active'`,
			match.CompetitionID,
		)
		if err == nil {
			defer bRows.Close()
			for bRows.Next() {
				var cid string
				if bRows.Scan(&cid) == nil && cid != "" {
					if _, exists := tiers[cid]; !exists {
						tiers[cid] = 2
					}
				}
			}
		}
	}
	return tiers, nil
}
