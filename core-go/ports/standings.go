package ports

import (
	"context"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// StandingsProvider defines the external contract for retrieving league table entries.
type StandingsProvider interface {
	FetchStandings(ctx context.Context, compCode string, season int) ([]domain.StandingEntry, error)
}
