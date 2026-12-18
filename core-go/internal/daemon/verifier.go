package daemon

import (
	"os"

	"github.com/dirzaaulia/footballclips/core-go/adapters/gemini"
)

// geminiDailyBudget caps video-watching calls per day, well under the free tier.
const geminiDailyBudget = 200

func newVerifier() *gemini.Verifier {
	return gemini.NewVerifier(os.Getenv("GEMINI_API_KEY"), os.Getenv("GEMINI_VIDEO_MODEL"), geminiDailyBudget)
}
