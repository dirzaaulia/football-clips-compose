package postgres

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
)

// LoadDailyQuota reads persistent YouTube Data API units consumed for a UTC date (YYYY-MM-DD).
func (r *Repository) LoadDailyQuota(ctx context.Context, quotaDate string) (int, error) {
	if r == nil || r.pool == nil {
		return 0, nil
	}
	var units int
	err := r.pool.QueryRow(ctx,
		`SELECT units_used FROM public.quota_usage_daily WHERE quota_date = $1::date`,
		quotaDate,
	).Scan(&units)
	if errors.Is(err, pgx.ErrNoRows) {
		return 0, nil
	}
	if err != nil {
		return 0, fmt.Errorf("load daily quota %s: %w", quotaDate, err)
	}
	return units, nil
}

// AddDailyQuota atomically increments YouTube Data API units for a UTC date (YYYY-MM-DD).
func (r *Repository) AddDailyQuota(ctx context.Context, quotaDate string, units int) (int, error) {
	if r == nil || r.pool == nil || units <= 0 {
		return 0, nil
	}
	var total int
	err := r.pool.QueryRow(ctx, `
		INSERT INTO public.quota_usage_daily (quota_date, units_used, updated_at)
		VALUES ($1::date, $2, NOW())
		ON CONFLICT (quota_date) DO UPDATE SET
			units_used = public.quota_usage_daily.units_used + EXCLUDED.units_used,
			updated_at = NOW()
		RETURNING units_used`,
		quotaDate, units,
	).Scan(&total)
	if err != nil {
		return 0, fmt.Errorf("add daily quota %s: %w", quotaDate, err)
	}
	return total, nil
}

// RaiseDailyQuota lifts a day's units to at least the given figure without ever lowering it.
func (r *Repository) RaiseDailyQuota(ctx context.Context, quotaDate string, units int) error {
	if r == nil || r.pool == nil || units <= 0 {
		return nil
	}
	_, err := r.pool.Exec(ctx, `
		INSERT INTO public.quota_usage_daily (quota_date, units_used, updated_at)
		VALUES ($1::date, $2, NOW())
		ON CONFLICT (quota_date) DO UPDATE SET
			units_used = GREATEST(public.quota_usage_daily.units_used, EXCLUDED.units_used),
			updated_at = NOW()`, quotaDate, units)
	if err != nil {
		return fmt.Errorf("raise daily quota %s: %w", quotaDate, err)
	}
	return nil
}
