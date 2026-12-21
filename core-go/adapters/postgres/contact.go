package postgres

import (
	"context"
	"fmt"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// InsertContactInquiry persists a validated public contact form inquiry into PostgreSQL 16.
func (r *Repository) InsertContactInquiry(ctx context.Context, in domain.ContactInquiryInput) (int64, error) {
	var id int64
	err := r.pool.QueryRow(
		ctx,
		`INSERT INTO public.contact_inquiries (name, email, category, message, ip_hash)
		 VALUES ($1, $2, $3, $4, NULLIF($5, ''))
		 RETURNING id`,
		in.Name, in.Email, in.Category, in.Message, in.IPHash,
	).Scan(&id)
	if err != nil {
		return 0, fmt.Errorf("insert contact inquiry: %w", err)
	}
	return id, nil
}
