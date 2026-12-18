package usecases

import (
	"fmt"
	"log/slog"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// gateViolation applies the shared highlight criteria (domain.CheckLinkedVideo) to a candidate right before it
// is persisted. It returns the first broken rule ("" when the candidate may be linked) and logs every violation.
func (uc *FindHighlightUseCase) gateViolation(match domain.Match, cand domain.VideoCandidate, role string) string {
	violations := domain.CheckLinkedVideo(match, asLinkedVideo(cand, role))
	for _, v := range violations {
		uc.logger.Warn("[GATE_REJECTED]",
			slog.Int64("match_id", match.ID),
			slog.String("role", role),
			slog.String("rule", v.Rule),
			slog.String("video_id", v.VideoID),
			slog.String("detail", v.Detail),
		)
	}
	if len(violations) == 0 {
		return ""
	}
	return violations[0].Rule
}

func asLinkedVideo(cand domain.VideoCandidate, role string) domain.LinkedVideo {
	return domain.LinkedVideo{
		VideoID:         cand.VideoID,
		Role:            role,
		Title:           cand.Title,
		Official:        cand.Tier > 0,
		PublishedAt:     cand.PublishedAt,
		DurationSeconds: cand.DurationSeconds,
		Tier:            cand.Tier,
		ChannelHandle:   cand.ChannelHandle,
		HasKeyword:      cand.HasKeyword,
		IsShort:         cand.IsShort,
		Verdict:         cand.Verdict,
	}
}

// EligibleCandidates keeps the videos that pass the gates, so a clip or full match that happens to play
// everywhere never outranks a real highlight.
func EligibleCandidates(match domain.Match, cands []domain.VideoCandidate, role string) []domain.VideoCandidate {
	out := make([]domain.VideoCandidate, 0, len(cands))
	for _, c := range cands {
		if len(domain.CheckLinkedVideo(match, asLinkedVideo(c, role))) == 0 {
			out = append(out, c)
		}
	}
	return out
}

// rejectionReason classifies why the AI stage produced no accepted candidate.
func rejectionReason(err error) string {
	if err != nil {
		return fmt.Sprintf("ERROR:AI_GATEWAY:%s", err.Error())
	}
	return "REJECTED_AI"
}

func (uc *FindHighlightUseCase) logRejection(match domain.Match, trace *domain.MatchWaterfallTrace) {
	uc.logger.Info("[NOT_FOUND_REASON]",
		slog.Int64("match_id", match.ID),
		slog.String("reason", trace.Reason),
		slog.Int("candidates", len(trace.Candidates)),
	)
}
