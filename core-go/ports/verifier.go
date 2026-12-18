package ports

import (
	"context"
	"errors"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// ErrVerifierBusy means the model quota is used up for now; callers skip verification instead of retrying.
var ErrVerifierBusy = errors.New("video verifier quota exhausted")

// ErrVideoUnwatchable means the model cannot open the video (private, region-locked for the model, removed).
var ErrVideoUnwatchable = errors.New("video cannot be watched by the verifier")

// VideoVerifier watches one YouTube video and says what kind of video it is for the given match.
type VideoVerifier interface {
	Verify(ctx context.Context, match domain.Match, videoID string) (domain.VideoVerdict, error)
}

// VerdictStore keeps one verdict per video so a video is judged only once.
type VerdictStore interface {
	GetVerdict(ctx context.Context, videoID string) (domain.VideoVerdict, bool, error)
	SaveVerdict(ctx context.Context, videoID string, v domain.VideoVerdict) error
}

// ErrVerifierUndecided means the models disagreed or were not sure; callers keep the current state.
var ErrVerifierUndecided = errors.New("video verifier undecided")
