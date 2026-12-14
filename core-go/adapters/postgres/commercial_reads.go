package postgres

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/ports"
	"github.com/jackc/pgx/v5"
)

var _ ports.CommercialDataRepository = (*Repository)(nil)

func clampPagination(page, perPage int) (int, int, int) {
	if page < 1 {
		page = 1
	}
	if perPage < 1 {
		perPage = 20
	}
	if perPage > 50 {
		perPage = 50
	}
	return page, perPage, (page - 1) * perPage
}

// ListCompetitionsPublic returns all active supported competitions.
func (r *Repository) ListCompetitionsPublic(ctx context.Context) ([]map[string]any, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT id, name, COALESCE(country_code, ''), COALESCE(type, 'LEAGUE'), COALESCE(emblem_url, ''), display_order
		FROM public.competitions
		WHERE is_active = true
		ORDER BY display_order ASC, id ASC`)
	if err != nil {
		return nil, fmt.Errorf("list public competitions: %w", err)
	}
	defer rows.Close()
	out := make([]map[string]any, 0)
	for rows.Next() {
		var id, name, country, ctype, emblem string
		var order int
		if err := rows.Scan(&id, &name, &country, &ctype, &emblem, &order); err != nil {
			return nil, fmt.Errorf("scan competition: %w", err)
		}
		out = append(out, map[string]any{
			"id": id, "name": name, "country_code": country, "type": ctype, "emblem_url": emblem, "display_order": order,
		})
	}
	return out, rows.Err()
}

// buildPublicMatchesWhere converts query filters into a parameterised WHERE clause.
func buildPublicMatchesWhere(q ports.CommercialMatchesQuery) (string, []any) {
	clauses := []string{"1=1"}
	args := []any{}
	add := func(cond string, v any) {
		args = append(args, v)
		clauses = append(clauses, strings.ReplaceAll(cond, "$N", fmt.Sprintf("$%d", len(args))))
	}
	if q.Competition != "" {
		add("competition_id = $N", strings.ToUpper(strings.TrimSpace(q.Competition)))
	}
	if q.Status != "" {
		add("status = $N", strings.ToUpper(strings.TrimSpace(q.Status)))
	}
	if q.DateFrom != nil {
		add("utc_date >= $N", *q.DateFrom)
	}
	if q.DateTo != nil {
		add("utc_date <= $N", *q.DateTo)
	}
	if q.TeamID > 0 {
		add("(home_team_id = $N OR away_team_id = $N)", q.TeamID)
	}
	if q.HasHighlight != nil {
		if *q.HasHighlight {
			clauses = append(clauses, "highlight_video_id IS NOT NULL")
		} else {
			clauses = append(clauses, "highlight_video_id IS NULL")
		}
	}
	if q.EmbeddableOnly {
		clauses = append(clauses, "COALESCE((youtube_region_info->>'embeddable')::boolean, false) IS TRUE")
	}
	return strings.Join(clauses, " AND "), args
}

// ListMatchesPublic returns paginated fixtures and results filtered by query params.
func (r *Repository) ListMatchesPublic(ctx context.Context, q ports.CommercialMatchesQuery) ([]map[string]any, int, error) {
	_, perPage, offset := clampPagination(q.Page, q.PerPage)
	where, args := buildPublicMatchesWhere(q)
	var total int
	if err := r.pool.QueryRow(ctx, "SELECT COUNT(*) FROM public.matches WHERE "+where, args...).Scan(&total); err != nil {
		return nil, 0, fmt.Errorf("count public matches: %w", err)
	}
	args = append(args, perPage, offset)
	sql := fmt.Sprintf(`
		SELECT id, competition_id, competition_name, utc_date, status, matchday,
		       home_team_id, home_team_name, home_team_crest,
		       away_team_id, away_team_name, away_team_crest,
		       home_score, away_score, highlight_video_id, youtube_region_info, season
		FROM public.matches
		WHERE %s
		ORDER BY utc_date DESC
		LIMIT $%d OFFSET $%d`, where, len(args)-1, len(args))
	rows, err := r.pool.Query(ctx, sql, args...)
	if err != nil {
		return nil, 0, fmt.Errorf("list public matches: %w", err)
	}
	defer rows.Close()
	out := make([]map[string]any, 0)
	for rows.Next() {
		item, err := scanPublicMatchRow(rows)
		if err != nil {
			return nil, 0, err
		}
		out = append(out, item)
	}
	return out, total, rows.Err()
}

// GetMatchByIDPublic returns a single match by ID.
func (r *Repository) GetMatchByIDPublic(ctx context.Context, matchID int64) (map[string]any, error) {
	row := r.pool.QueryRow(ctx, `
		SELECT id, competition_id, competition_name, utc_date, status, matchday,
		       home_team_id, home_team_name, home_team_crest,
		       away_team_id, away_team_name, away_team_crest,
		       home_score, away_score, highlight_video_id, youtube_region_info, season
		FROM public.matches WHERE id = $1`, matchID)
	item, err := scanPublicMatchRow(row)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	return item, nil
}

func scanPublicMatchRow(s pgx.Row) (map[string]any, error) {
	var id int64
	var homeID, awayID *int64
	var compID, compName, status, homeName, awayName string
	var homeCrest, awayCrest *string
	var utcDate time.Time
	var matchday, homeScore, awayScore, season *int
	var hlID *string
	var regRaw []byte
	if err := s.Scan(
		&id, &compID, &compName, &utcDate, &status, &matchday,
		&homeID, &homeName, &homeCrest, &awayID, &awayName, &awayCrest,
		&homeScore, &awayScore, &hlID, &regRaw, &season,
	); err != nil {
		return nil, err
	}
	var reg map[string]any
	if len(regRaw) > 0 {
		_ = json.Unmarshal(regRaw, &reg)
	}
	return map[string]any{
		"id": id, "competition_id": compID, "competition_name": compName,
		"utc_date": utcDate, "status": status, "matchday": matchday, "season": season,
		"home_team": map[string]any{"id": homeID, "name": homeName, "crest": homeCrest},
		"away_team": map[string]any{"id": awayID, "name": awayName, "crest": awayCrest},
		"score":     map[string]any{"home": homeScore, "away": awayScore},
		"highlight": map[string]any{"video_id": hlID, "region_info": reg},
	}, nil
}
