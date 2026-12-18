package daemon

import (
	"context"
	"testing"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
	"github.com/dirzaaulia/footballclips/core-go/usecases"
)

type fixedVerifier struct {
	v   domain.VideoVerdict
	err error
}

func (f fixedVerifier) Verify(context.Context, domain.Match, string) (domain.VideoVerdict, error) {
	return f.v, f.err
}

func depsWith(v ports.VideoVerifier) *cycleDeps {
	return &cycleDeps{hlUC: usecases.NewFindHighlightUseCase(nil, nil, nil, nil, true).WithVerifier(v, nil)}
}

func TestAuditCutsOnlyOnAgreedNegativeVerdict(t *testing.T) {
	m := domain.Match{}
	cases := map[string]struct {
		v    fixedVerifier
		want bool
	}{
		"quota exhausted keeps the link": {fixedVerifier{err: ports.ErrVerifierBusy}, false},
		"models undecided keep the link": {fixedVerifier{err: ports.ErrVerifierUndecided}, false},
		"unwatchable keeps the link":     {fixedVerifier{err: ports.ErrVideoUnwatchable}, false},
		"press cuts the link":            {fixedVerifier{v: domain.VideoVerdict{Kind: domain.VerdictPress}}, true},
		"full highlight keeps the link":  {fixedVerifier{v: domain.VideoVerdict{Kind: domain.VerdictFullHighlight, GoalsShown: 3}}, false},
	}
	for name, c := range cases {
		if got := auditVerdictBlocks(context.Background(), depsWith(c.v), m, "vid"); got != c.want {
			t.Errorf("%s: got %v want %v", name, got, c.want)
		}
	}
}
