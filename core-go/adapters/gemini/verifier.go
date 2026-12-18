// Package gemini asks the Gemini API to watch a public YouTube video and classify it.
package gemini

import (
	"context"
	"errors"
	"strings"
	"sync"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

const (
	// DefaultModels runs from the newest free model to the stable safety net.
	DefaultModels  = "gemini-4-hydrogen,gemini-3.8-flash,gemini-3.7-flash,gemini-3.1-flash-lite"
	sureConfidence = 0.85
	busyFor        = time.Hour
	slowFor        = 10 * time.Minute
	goneFor        = 24 * time.Hour
)

// Verifier walks a chain of free models. A model that is out of quota, too slow or retired is skipped for a while.
// A verdict that is not a confident full highlight needs a second model to agree.
type Verifier struct {
	apiKey string
	models []string
	caller func(ctx context.Context, model string, m domain.Match, videoID string) (domain.VideoVerdict, error)

	mu          sync.Mutex
	skipUntil   map[string]time.Time
	callsToday  int
	dayOfCalls  string
	dailyBudget int
}

// NewVerifier builds the chain from a comma separated model list (empty means DefaultModels).
func NewVerifier(apiKey, models string, dailyBudget int) *Verifier {
	if strings.TrimSpace(models) == "" {
		models = DefaultModels
	}
	v := &Verifier{apiKey: apiKey, skipUntil: map[string]time.Time{}, dailyBudget: dailyBudget}
	for _, name := range strings.Split(models, ",") {
		if name = strings.TrimSpace(name); name != "" {
			v.models = append(v.models, name)
		}
	}
	v.caller = v.callModel
	return v
}

// Verify implements ports.VideoVerifier.
func (v *Verifier) Verify(ctx context.Context, m domain.Match, videoID string) (domain.VideoVerdict, error) {
	first, rest, err := v.ask(ctx, m, videoID, v.models)
	if err != nil {
		return domain.VideoVerdict{}, err
	}
	if first.Kind == domain.VerdictFullHighlight && first.Confidence >= sureConfidence {
		return first, nil
	}
	second, _, err := v.ask(ctx, m, videoID, rest)
	if err != nil || second.Kind != first.Kind {
		return domain.VideoVerdict{}, ports.ErrVerifierUndecided
	}
	second.Confidence = (first.Confidence + second.Confidence) / 2
	return second, nil
}

// ask tries the models in order and returns the first answer plus the models after the one that answered.
func (v *Verifier) ask(ctx context.Context, m domain.Match, videoID string, models []string) (domain.VideoVerdict, []string, error) {
	for i, model := range models {
		if !v.usable(model) {
			continue
		}
		verdict, err := v.caller(ctx, model, m, videoID)
		switch {
		case err == nil:
			return verdict, models[i+1:], nil
		case errors.Is(err, ports.ErrVideoUnwatchable):
			return domain.VideoVerdict{}, nil, err
		default:
			v.skip(model, err)
		}
	}
	return domain.VideoVerdict{}, nil, ports.ErrVerifierBusy
}

func (v *Verifier) usable(model string) bool {
	v.mu.Lock()
	defer v.mu.Unlock()
	if v.apiKey == "" || time.Now().Before(v.skipUntil[model]) {
		return false
	}
	day := time.Now().UTC().Format("2006-01-02")
	if v.dayOfCalls != day {
		v.dayOfCalls, v.callsToday = day, 0
	}
	if v.dailyBudget > 0 && v.callsToday >= v.dailyBudget {
		return false
	}
	v.callsToday++
	return true
}

func (v *Verifier) skip(model string, err error) {
	d := slowFor
	switch {
	case errors.Is(err, ports.ErrVerifierBusy):
		d = busyFor
	case errors.Is(err, errModelGone):
		d = goneFor
	}
	v.mu.Lock()
	v.skipUntil[model] = time.Now().Add(d)
	v.mu.Unlock()
}
