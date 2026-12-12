package postgres

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

// ListStandingsPublic returns standings rows for a competition and season.
func (r *Repository) ListStandingsPublic(ctx context.Context, competition string, season int) ([]map[string]any, error) {
	if season <= 0 {
		season = domain.ActiveSeason(time.Now().UTC())
	}
	rows, err := r.pool.Query(ctx, `
		SELECT position, team_id, team_name, COALESCE(crest_url, ''), played_games,
		       won, draw, lost, points, goals_for, goals_against, goal_difference
		FROM public.standings
		WHERE competition_code = $1 AND season = $2
		ORDER BY position ASC`, strings.ToUpper(strings.TrimSpace(competition)), season)
	if err != nil {
		return nil, fmt.Errorf("list public standings: %w", err)
	}
	defer rows.Close()
	out := make([]map[string]any, 0)
	for rows.Next() {
		var pos, played, won, draw, lost, pts, gf, ga, gd int
		var teamID int64
		var name, crest string
		if err := rows.Scan(&pos, &teamID, &name, &crest, &played, &won, &draw, &lost, &pts, &gf, &ga, &gd); err != nil {
			return nil, fmt.Errorf("scan standings: %w", err)
		}
		out = append(out, map[string]any{
			"position": pos, "team_id": teamID, "team_name": name, "crest_url": crest,
			"played_games": played, "won": won, "draw": draw, "lost": lost, "points": pts,
			"goals_for": gf, "goals_against": ga, "goal_difference": gd,
		})
	}
	return out, rows.Err()
}

// ListClubsPublic returns paginated active clubs.
func (r *Repository) ListClubsPublic(ctx context.Context, competition, search string, page, perPage int) ([]map[string]any, int, error) {
	_, perPage, offset := clampPagination(page, perPage)
	clauses := []string{"is_active = true"}
	args := []any{}
	if competition != "" {
		args = append(args, strings.ToUpper(strings.TrimSpace(competition)))
		clauses = append(clauses, fmt.Sprintf("competition_code = $%d", len(args)))
	}
	if search != "" {
		args = append(args, "%"+strings.TrimSpace(search)+"%")
		clauses = append(clauses, fmt.Sprintf("name ILIKE $%d", len(args)))
	}
	where := strings.Join(clauses, " AND ")
	var total int
	if err := r.pool.QueryRow(ctx, "SELECT COUNT(*) FROM public.supported_clubs WHERE "+where, args...).Scan(&total); err != nil {
		return nil, 0, fmt.Errorf("count public clubs: %w", err)
	}
	args = append(args, perPage, offset)
	rows, err := r.pool.Query(ctx, fmt.Sprintf(`
		SELECT id, COALESCE(team_id, 0), name, competition_code, COALESCE(crest_url, ''), COALESCE(youtube_channel_id, '')
		FROM public.supported_clubs WHERE %s ORDER BY name ASC LIMIT $%d OFFSET $%d`, where, len(args)-1, len(args)), args...)
	if err != nil {
		return nil, 0, fmt.Errorf("list public clubs: %w", err)
	}
	defer rows.Close()
	out := make([]map[string]any, 0)
	for rows.Next() {
		var id, name, comp, crest, ch string
		var tid int64
		if err := rows.Scan(&id, &tid, &name, &comp, &crest, &ch); err != nil {
			return nil, 0, fmt.Errorf("scan club: %w", err)
		}
		out = append(out, map[string]any{
			"id": id, "team_id": tid, "name": name, "competition_id": comp, "crest_url": crest, "youtube_channel_id": ch,
		})
	}
	return out, total, rows.Err()
}

// ListHighlightsPublic returns matches that already have linked highlights.
func (r *Repository) ListHighlightsPublic(ctx context.Context, competition string, embedOnly bool, page, perPage int) ([]map[string]any, int, error) {
	hasHL := true
	return r.ListMatchesPublic(ctx, ports.CommercialMatchesQuery{
		Competition: competition, HasHighlight: &hasHL, EmbeddableOnly: embedOnly, Page: page, PerPage: perPage,
	})
}

// ListShortsPublic returns paginated embeddable football shorts.
func (r *Repository) ListShortsPublic(ctx context.Context, competition string, page, perPage int) ([]map[string]any, int, error) {
	_, perPage, offset := clampPagination(page, perPage)
	clauses := []string{"1=1"}
	args := []any{}
	if competition != "" {
		args = append(args, strings.ToUpper(strings.TrimSpace(competition)))
		clauses = append(clauses, fmt.Sprintf("category = $%d", len(args)))
	}
	where := strings.Join(clauses, " AND ")
	var total int
	if err := r.pool.QueryRow(ctx, "SELECT COUNT(*) FROM public.football_shorts WHERE "+where, args...).Scan(&total); err != nil {
		return nil, 0, fmt.Errorf("count public shorts: %w", err)
	}
	args = append(args, perPage, offset)
	rows, err := r.pool.Query(ctx, fmt.Sprintf(`
		SELECT youtube_video_id, title, COALESCE(channel_name, ''), COALESCE(category, ''),
		       duration_seconds, COALESCE(like_count, 0), published_at
		FROM public.football_shorts WHERE %s ORDER BY published_at DESC LIMIT $%d OFFSET $%d`, where, len(args)-1, len(args)), args...)
	if err != nil {
		return nil, 0, fmt.Errorf("list public shorts: %w", err)
	}
	defer rows.Close()
	out := make([]map[string]any, 0)
	for rows.Next() {
		var vid, title, ch, cat string
		var dur int
		var likes int64
		var pub time.Time
		if err := rows.Scan(&vid, &title, &ch, &cat, &dur, &likes, &pub); err != nil {
			return nil, 0, fmt.Errorf("scan short: %w", err)
		}
		out = append(out, map[string]any{
			"youtube_video_id": vid, "title": title, "channel_name": ch, "category": cat,
			"duration_seconds": dur, "like_count": likes, "published_at": pub,
		})
	}
	return out, total, rows.Err()
}
