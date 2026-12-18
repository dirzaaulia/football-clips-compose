package usecases

import (
	"context"
	"errors"
	"log/slog"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

// WithVerifier adds a video-watching model for the candidates the title rules cannot decide.
func (uc *FindHighlightUseCase) WithVerifier(v ports.VideoVerifier, store ports.VerdictStore) *FindHighlightUseCase {
	uc.verifier, uc.verdicts = v, store
	return uc
}

// VerifyCandidates fills Verdict on the ambiguous candidates. A stored verdict is reused; a new one is asked once and
// saved. When the model is out of quota the candidate stays unverified, which the gate treats as not proven.
func (uc *FindHighlightUseCase) VerifyCandidates(
	ctx context.Context, match domain.Match, cands []domain.VideoCandidate,
) []domain.VideoCandidate {
	if uc.verifier == nil {
		return cands
	}
	for i := range cands {
		if !domain.NeedsVerdict(match, cands[i]) {
			continue
		}
		verdict, ok := uc.verdictFor(ctx, match, cands[i].VideoID)
		if ok {
			cands[i].Verdict = verdict.FinalKind(match)
		}
	}
	return cands
}

func (uc *FindHighlightUseCase) verdictFor(ctx context.Context, m domain.Match, videoID string) (domain.VideoVerdict, bool) {
	if uc.verdicts != nil {
		if v, found, err := uc.verdicts.GetVerdict(ctx, videoID); err == nil && found {
			return v, true
		}
	}
	if _, no := uc.unwatchable.Load(videoID); no {
		return domain.VideoVerdict{}, false
	}
	v, err := uc.verifier.Verify(ctx, m, videoID)
	switch {
	case err == nil:
		uc.saveVerdict(ctx, videoID, v)
		uc.logger.Info("[VERIFY]", slog.Int64("match_id", m.ID), slog.String("video_id", videoID),
			slog.String("kind", v.Kind), slog.Int("goals_shown", v.GoalsShown), slog.String("reason", v.Reason))
		return v, true
	case errors.Is(err, ports.ErrVideoUnwatchable):
		uc.unwatchable.Store(videoID, true)
		uc.logger.Warn("[VERIFY_UNWATCHABLE]", slog.String("video_id", videoID))
	case errors.Is(err, ports.ErrVerifierBusy):
		uc.logger.Info("[VERIFY_BUSY]", slog.String("video_id", videoID))
	default:
		uc.logger.Warn("[VERIFY_FAILED]", slog.String("video_id", videoID), slog.String("err", err.Error()))
	}
	return domain.VideoVerdict{}, false
}

func (uc *FindHighlightUseCase) saveVerdict(ctx context.Context, videoID string, v domain.VideoVerdict) {
	if uc.verdicts == nil {
		return
	}
	if err := uc.verdicts.SaveVerdict(ctx, videoID, v); err != nil {
		uc.logger.Warn("[VERIFY_SAVE_FAILED]", slog.String("video_id", videoID), slog.String("err", err.Error()))
	}
}

// VerdictKind returns what the verifier says about a linked video: the stored verdict, or a fresh one.
// ok is false when no verdict could be reached (quota, undecided models, unwatchable video); callers keep the link.
func (uc *FindHighlightUseCase) VerdictKind(ctx context.Context, match domain.Match, videoID string) (string, bool) {
	if uc.verifier == nil {
		return "", false
	}
	v, ok := uc.verdictFor(ctx, match, videoID)
	if !ok {
		return "", false
	}
	return v.FinalKind(match), true
}
