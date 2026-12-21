package httpapi

import (
	"crypto/sha256"
	"encoding/hex"
	"log/slog"
	"net/http"
	"net/mail"
	"strings"
	"unicode/utf8"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

var allowedContactCategories = map[string]bool{
	"Editorial Feedback": true,
	"Corrections":        true,
	"Advertising":        true,
	"Copyright":          true,
	"Technical":          true,
	"General":            true,
}

func hashClientIP(ip string) string {
	sum := sha256.Sum256([]byte(strings.TrimSpace(ip)))
	return hex.EncodeToString(sum[:8])
}

func (s *Server) handleCreateContact(w http.ResponseWriter, r *http.Request) {
	if s.cfg.Repo == nil {
		writeError(w, r, http.StatusServiceUnavailable, "DB_UNAVAILABLE", "repository unavailable")
		return
	}
	var in domain.ContactInquiryInput
	if !decodeLimitedJSON(w, r, 16<<10, &in) {
		return
	}
	in.Name = clampRunes(in.Name, 120)
	in.Email = clampRunes(strings.ToLower(in.Email), 254)
	in.Category = clampRunes(in.Category, 60)
	in.Message = clampRunes(in.Message, 3000)

	if in.Name == "" || in.Email == "" || in.Message == "" {
		writeError(w, r, http.StatusBadRequest, "VALIDATION_ERROR", "name, email, and message are required")
		return
	}
	if _, err := mail.ParseAddress(in.Email); err != nil {
		writeError(w, r, http.StatusBadRequest, "VALIDATION_ERROR", "a valid email address is required")
		return
	}
	if utf8.RuneCountInString(in.Message) < 10 {
		writeError(w, r, http.StatusBadRequest, "VALIDATION_ERROR", "message must be at least 10 characters")
		return
	}
	if !allowedContactCategories[in.Category] {
		in.Category = "General"
	}
	in.IPHash = hashClientIP(clientIP(r))

	id, err := s.cfg.Repo.InsertContactInquiry(r.Context(), in)
	if err != nil {
		s.logger.Error("[CONTACT_INQUIRY_ERROR]", slog.String("err", err.Error()))
		writeError(w, r, http.StatusInternalServerError, "DB_ERROR", "failed to save inquiry")
		return
	}
	s.logger.Info("[CONTACT_INQUIRY]",
		slog.Int64("id", id),
		slog.String("category", in.Category),
	)
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "id": id})
}
