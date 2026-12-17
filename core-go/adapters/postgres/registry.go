package postgres

import (
	"context"
	"fmt"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/jackc/pgx/v5/pgxpool"
)

// ReloadRegistry re-reads competition feeds and team aliases, so data edits apply without a deploy.
func (r *Repository) ReloadRegistry(ctx context.Context) error {
	return loadRegistry(ctx, r.pool)
}

func loadRegistry(ctx context.Context, pool *pgxpool.Pool) error {
	feeds, err := queryFeeds(ctx, pool)
	if err != nil {
		return fmt.Errorf("load competition feeds: %w", err)
	}
	aliases, search, err := queryAliases(ctx, pool)
	if err != nil {
		return fmt.Errorf("load team aliases: %w", err)
	}
	domain.SetCompetitionFeeds(feeds)
	domain.SetTeamAliases(aliases, search)
	return nil
}

func queryFeeds(ctx context.Context, pool *pgxpool.Pool) ([]domain.CompetitionFeed, error) {
	rows, err := pool.Query(ctx, `SELECT competition_id, espn_slug, name, type, highlight_keyword,
		include_matches, include_standings, sync_order FROM competition_feeds`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []domain.CompetitionFeed
	for rows.Next() {
		var f domain.CompetitionFeed
		if err := rows.Scan(&f.Code, &f.Slug, &f.Name, &f.Type, &f.Keyword, &f.Matches, &f.Standings, &f.Sort); err != nil {
			return nil, err
		}
		out = append(out, f)
	}
	return out, rows.Err()
}

func queryAliases(ctx context.Context, pool *pgxpool.Pool) (map[string][]string, map[string]string, error) {
	rows, err := pool.Query(ctx, `SELECT team, alias, is_search_name FROM team_aliases`)
	if err != nil {
		return nil, nil, err
	}
	defer rows.Close()
	aliases, search := map[string][]string{}, map[string]string{}
	for rows.Next() {
		var team, alias string
		var isSearch bool
		if err := rows.Scan(&team, &alias, &isSearch); err != nil {
			return nil, nil, err
		}
		if isSearch {
			search[team] = alias
		} else {
			aliases[team] = append(aliases[team], alias)
		}
	}
	return aliases, search, rows.Err()
}
