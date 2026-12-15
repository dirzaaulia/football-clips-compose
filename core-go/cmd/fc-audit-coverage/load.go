package main

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/jackc/pgx/v5/pgxpool"
)

type coverageRow struct {
	Match  domain.Match
	Reason string
}

// loadCoverageRows reads finished matches of the active season plus the latest pipeline trace outcome.
func loadCoverageRows(ctx context.Context, pool *pgxpool.Pool) ([]coverageRow, error) {
	const q = `
		SELECT m.id, m.competition_id, m.utc_date, m.home_team_name, m.away_team_name,
		       m.highlight_video_id, m.backup_highlight_video_id,
		       m.youtube_region_info, m.backup_youtube_region_info, m.highlight_videos::text,
		       COALESCE(t.outcome, 'NEVER_SWEPT')
		FROM matches m
		LEFT JOIN LATERAL (
		    SELECT CASE
		        WHEN metadata->>'outcome' = 'NOT_FOUND' AND jsonb_typeof(metadata->'candidates') = 'array' THEN 'REJECTED_WITH_CANDIDATES'
		        WHEN metadata->>'outcome' = 'NOT_FOUND' THEN 'NO_CANDIDATES'
		        ELSE metadata->>'outcome' END AS outcome
		    FROM worker_events
		    WHERE action = 'WATERFALL_TRACE' AND (metadata->>'match_id')::bigint = m.id
		    ORDER BY "timestamp" DESC LIMIT 1
		) t ON TRUE
		WHERE m.status = 'FINISHED' AND m.season >= public.active_season()`
	rows, err := pool.Query(ctx, q)
	if err != nil {
		return nil, fmt.Errorf("query coverage rows: %w", err)
	}
	defer rows.Close()
	var out []coverageRow
	for rows.Next() {
		var r coverageRow
		var reg, breg, hv *string
		if err := rows.Scan(&r.Match.ID, &r.Match.CompetitionID, &r.Match.UTCDate, &r.Match.HomeTeamName,
			&r.Match.AwayTeamName, &r.Match.HighlightVideoID, &r.Match.BackupHighlightVideoID, &reg, &breg, &hv, &r.Reason); err != nil {
			return nil, fmt.Errorf("scan coverage row: %w", err)
		}
		if hv != nil && *hv != "" {
			_ = json.Unmarshal([]byte(*hv), &r.Match.HighlightVideos)
		}
		r.Match.RegionInfo = parseRegion(reg)
		r.Match.BackupRegionInfo = parseRegion(breg)
		out = append(out, r)
	}
	return out, rows.Err()
}

func parseRegion(raw *string) *domain.RegionInfo {
	if raw == nil || *raw == "" {
		return nil
	}
	var reg domain.RegionInfo
	if json.Unmarshal([]byte(*raw), &reg) != nil {
		return nil
	}
	return &reg
}
