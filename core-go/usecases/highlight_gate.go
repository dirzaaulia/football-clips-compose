package usecases

import (
	"fmt"
	"log/slog"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// gateViolation applies the shared highlight criteria (domain.CheckLinkedVideo) to a candidate right before it
// is persisted. It returns the first broken rule ("" when the candidate may be linked) and logs every violation.
func (uc *FindHighlightUseCase) gateViolation(match domain.Match, cand domain.VideoCandidate, role string) string {
	lv := domain.LinkedVideo{
		VideoID:         cand.VideoID,
		Role:            role,
		Title:           cand.Title,
		Official:        cand.Tier > 0,
		PublishedAt:     cand.PublishedAt,
		DurationSeconds: cand.DurationSeconds,
		Tier:            cand.Tier,
	}
	violations := domain.CheckLinkedVideo(match, lv)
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
