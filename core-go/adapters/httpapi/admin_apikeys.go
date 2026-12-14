package httpapi

import (
	"encoding/json"
	"net/http"
	"strings"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type createAPIKeyRequest struct {
	OwnerName  string   `json:"owner_name"`
	OwnerEmail string   `json:"owner_email"`
	PlanTier   string   `json:"plan_tier"`
	RPMLimit   int      `json:"rpm_limit"`
	DailyQuota int      `json:"daily_quota"`
	AllowedIPs []string `json:"allowed_ips"`
}

func (s *Server) handleAdminListAPIKeys(w http.ResponseWriter, r *http.Request) {
	if s.cfg.APIKeyRepo == nil {
		writeError(w, r, http.StatusServiceUnavailable, "API_KEYS_UNAVAILABLE", "api key repository unavailable")
		return
	}
	keys, err := s.cfg.APIKeyRepo.ListAPIKeys(r.Context(), 100)
	if err != nil {
		writeError(w, r, http.StatusInternalServerError, "LIST_KEYS_FAILED", "failed to list api keys")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"keys": keys})
}

func (s *Server) handleAdminCreateAPIKey(w http.ResponseWriter, r *http.Request) {
	if s.cfg.APIKeyRepo == nil {
		writeError(w, r, http.StatusServiceUnavailable, "API_KEYS_UNAVAILABLE", "api key repository unavailable")
		return
	}
	var req createAPIKeyRequest
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192)).Decode(&req); err != nil {
		writeError(w, r, http.StatusBadRequest, "INVALID_JSON", "invalid request body")
		return
	}
	owner := strings.TrimSpace(req.OwnerName)
	if owner == "" {
		writeError(w, r, http.StatusBadRequest, "OWNER_REQUIRED", "owner_name is required")
		return
	}
	tier := req.normalizeLimits()
	raw, prefix, hash, err := generateRawAPIKey()
	if err != nil {
		writeError(w, r, http.StatusInternalServerError, "KEY_GEN_FAILED", "failed to generate key")
		return
	}
	created, err := s.cfg.APIKeyRepo.CreateAPIKey(r.Context(), domain.APIKeyRecord{
		KeyHash:    hash,
		KeyPrefix:  prefix,
		OwnerName:  owner,
		OwnerEmail: strings.TrimSpace(req.OwnerEmail),
		PlanTier:   string(tier),
		RPMLimit:   req.RPMLimit,
		DailyQuota: req.DailyQuota,
		AllowedIPs: req.AllowedIPs,
	})
	if err != nil {
		writeError(w, r, http.StatusInternalServerError, "CREATE_KEY_FAILED", "failed to save api key")
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{
		"key":     created,
		"raw_key": raw,
	})
}

// normalizeLimits resolves the plan tier (defaulting to FREE) and fills
// non-positive RPM/quota limits with the tier defaults.
func (req *createAPIKeyRequest) normalizeLimits() domain.APIPlanTier {
	tier := domain.APIPlanTier(strings.ToUpper(strings.TrimSpace(req.PlanTier)))
	if tier != domain.PlanTierPro && tier != domain.PlanTierEnterprise {
		tier = domain.PlanTierFree
	}
	defRPM, defQuota := domain.TierDefaults(tier)
	if req.RPMLimit <= 0 {
		req.RPMLimit = defRPM
	}
	if req.DailyQuota <= 0 {
		req.DailyQuota = defQuota
	}
	return tier
}

func (s *Server) handleAdminSetAPIKeyStatus(status string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if s.cfg.APIKeyRepo == nil {
			writeError(w, r, http.StatusServiceUnavailable, "API_KEYS_UNAVAILABLE", "api key repository unavailable")
			return
		}
		keyID := strings.TrimSpace(r.PathValue("id"))
		if keyID == "" {
			writeError(w, r, http.StatusBadRequest, "KEY_ID_REQUIRED", "key id required")
			return
		}
		var body struct {
			Reason string `json:"reason"`
		}
		_ = json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&body)
		reason := strings.TrimSpace(body.Reason)
		if status == "ACTIVE" {
			reason = ""
		} else if reason == "" {
			reason = "Admin action"
		}
		if err := s.cfg.APIKeyRepo.UpdateAPIKeyStatus(r.Context(), keyID, status, reason); err != nil {
			writeError(w, r, http.StatusInternalServerError, "UPDATE_STATUS_FAILED", "failed to update key status")
			return
		}
		if s.keyManager != nil {
			s.keyManager.invalidateAll()
		}
		writeJSON(w, http.StatusOK, map[string]any{"id": keyID, "status": status})
	}
}

func (s *Server) handleAdminDeleteAPIKey(w http.ResponseWriter, r *http.Request) {
	if s.cfg.APIKeyRepo == nil {
		writeError(w, r, http.StatusServiceUnavailable, "API_KEYS_UNAVAILABLE", "api key repository unavailable")
		return
	}
	keyID := strings.TrimSpace(r.PathValue("id"))
	if err := s.cfg.APIKeyRepo.DeleteAPIKey(r.Context(), keyID); err != nil {
		writeError(w, r, http.StatusInternalServerError, "DELETE_FAILED", "failed to delete api key")
		return
	}
	if s.keyManager != nil {
		s.keyManager.invalidateAll()
	}
	writeJSON(w, http.StatusOK, map[string]any{"deleted": true, "id": keyID})
}

func (s *Server) handleAdminListAPIAbuse(w http.ResponseWriter, r *http.Request) {
	if s.cfg.APIKeyRepo == nil {
		writeError(w, r, http.StatusServiceUnavailable, "API_KEYS_UNAVAILABLE", "api key repository unavailable")
		return
	}
	events, err := s.cfg.APIKeyRepo.ListAPIAbuseEvents(r.Context(), 100)
	if err != nil {
		writeError(w, r, http.StatusInternalServerError, "LIST_ABUSE_FAILED", "failed to list abuse events")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"events": events})
}
