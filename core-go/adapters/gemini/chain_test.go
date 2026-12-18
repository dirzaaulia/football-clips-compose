package gemini

import (
	"context"
	"errors"
	"testing"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

func chain(answers map[string]domain.VideoVerdict, errs map[string]error) (*Verifier, *[]string) {
	var called []string
	v := NewVerifier("key", "m1,m2,m3", 0)
	v.caller = func(_ context.Context, model string, _ domain.Match, _ string) (domain.VideoVerdict, error) {
		called = append(called, model)
		if err := errs[model]; err != nil {
			return domain.VideoVerdict{}, err
		}
		return answers[model], nil
	}
	return v, &called
}

func TestConfidentFullHighlightNeedsOneModel(t *testing.T) {
	v, called := chain(map[string]domain.VideoVerdict{"m1": {Kind: domain.VerdictFullHighlight, Confidence: 0.95}}, nil)
	got, err := v.Verify(context.Background(), domain.Match{}, "x")
	if err != nil || got.Kind != domain.VerdictFullHighlight || len(*called) != 1 {
		t.Fatalf("got %+v err %v called %v", got, err, *called)
	}
}

func TestNegativeVerdictNeedsSecondOpinionAndSkipsBusyModel(t *testing.T) {
	v, called := chain(
		map[string]domain.VideoVerdict{"m2": {Kind: domain.VerdictPress, Confidence: 1}, "m3": {Kind: domain.VerdictPress, Confidence: 0.9}},
		map[string]error{"m1": ports.ErrVerifierBusy},
	)
	got, err := v.Verify(context.Background(), domain.Match{}, "x")
	if err != nil || got.Kind != domain.VerdictPress || len(*called) != 3 {
		t.Fatalf("got %+v err %v called %v", got, err, *called)
	}
	*called = nil
	if _, err := v.Verify(context.Background(), domain.Match{}, "y"); err != nil || (*called)[0] != "m2" {
		t.Fatalf("busy model must be skipped, called %v err %v", *called, err)
	}
}

func TestDisagreementIsUndecided(t *testing.T) {
	v, _ := chain(map[string]domain.VideoVerdict{
		"m1": {Kind: domain.VerdictPress, Confidence: 1}, "m2": {Kind: domain.VerdictFullHighlight, Confidence: 0.9},
	}, nil)
	if _, err := v.Verify(context.Background(), domain.Match{}, "x"); !errors.Is(err, ports.ErrVerifierUndecided) {
		t.Fatalf("want undecided, got %v", err)
	}
}
