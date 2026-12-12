package httpapi

import (
	"crypto/subtle"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"strings"
)

type revenueCatWebhookPayload struct {
	Event struct {
		ID                string   `json:"id"`
		Type              string   `json:"type"`
		AppUserID         string   `json:"app_user_id"`
		OriginalAppUserID string   `json:"original_app_user_id"`
		CancelReason      string   `json:"cancel_reason"`
		EventTimestampMs  int64    `json:"event_timestamp_ms"`
		EntitlementIDs    []string `json:"entitlement_ids"`
		TransferredFrom   []string `json:"transferred_from"`
		TransferredTo     []string `json:"transferred_to"`
	} `json:"event"`
}

func (s *Server) handleRevenueCatWebhook(w http.ResponseWriter, r *http.Request) {
	if strings.TrimSpace(s.cfg.RevenueCatSecret) == "" {
		writeError(w, r, http.StatusServiceUnavailable, "WEBHOOK_UNCONFIGURED", "webhook secret not configured")
		return
	}
	if !constantTimeWebhookSecretMatch(r.Header.Get("Authorization"), s.cfg.RevenueCatSecret) {
		writeError(w, r, http.StatusUnauthorized, "UNAUTHORIZED", "invalid authorization header")
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, 256<<10)
	body, err := io.ReadAll(r.Body)
	if err != nil {
		writeError(w, r, http.StatusBadRequest, "INVALID_BODY", "failed to read request body")
		return
	}
	var payload revenueCatWebhookPayload
	if err := json.Unmarshal(body, &payload); err != nil {
		writeError(w, r, http.StatusBadRequest, "MALFORMED_JSON", "invalid webhook json")
		return
	}
	s.processRevenueCatEvent(w, r, payload)
}

func (s *Server) processRevenueCatEvent(w http.ResponseWriter, r *http.Request, payload revenueCatWebhookPayload) {
	ev := payload.Event
	userID := strings.TrimSpace(ev.AppUserID)
	if userID == "" {
		userID = strings.TrimSpace(ev.OriginalAppUserID)
	}
	if ev.Type == "TRANSFER" && len(ev.TransferredTo) > 0 && strings.TrimSpace(ev.TransferredTo[0]) != "" {
		userID = strings.TrimSpace(ev.TransferredTo[0])
	}
	if ev.ID == "" || ev.Type == "" || userID == "" {
		writeError(w, r, http.StatusBadRequest, "MISSING_FIELDS", "event.id, event.type, and user_id are required")
		return
	}
	if s.cfg.Repo == nil {
		writeError(w, r, http.StatusServiceUnavailable, "DB_UNAVAILABLE", "repository unavailable")
		return
	}

	isPremium, shouldUpdate := mapRevenueCatEntitlement(ev.Type, ev.CancelReason, ev.EntitlementIDs)
	alreadyProcessed, err := s.cfg.Repo.ProcessRevenueCatEventTx(
		r.Context(), ev.ID, ev.Type, userID, ev.EventTimestampMs, isPremium, shouldUpdate,
	)
	if err != nil {
		s.logger.Error("[RC_WEBHOOK_TX_ERR]", slog.String("user_id", userID), slog.String("err", err.Error()))
		writeError(w, r, http.StatusInternalServerError, "DB_ERROR", "failed to process webhook transaction")
		return
	}
	if alreadyProcessed {
		writeJSON(w, http.StatusOK, map[string]any{"received": true, "deduplicated": true})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"received": true, "user_id": userID, "updated": shouldUpdate})
}

func mapRevenueCatEntitlement(eventType, cancelReason string, entitlementIDs []string) (isPremium bool, shouldUpdate bool) {
	switch strings.ToUpper(strings.TrimSpace(eventType)) {
	case "INITIAL_PURCHASE", "RENEWAL", "UNCANCELLATION", "PRODUCT_CHANGE", "TEMPORARY_ENTITLEMENT_GRANT", "TRANSFER":
		if len(entitlementIDs) == 0 || hasEntitlementID(entitlementIDs, "remove_ads") {
			return true, true
		}
		return false, false
	case "NON_RENEWING_PURCHASE":
		if hasEntitlementID(entitlementIDs, "remove_ads") {
			return true, true
		}
		return false, false
	case "EXPIRATION", "REFUND", "SUBSCRIPTION_PAUSED":
		return false, true
	case "CANCELLATION":
		if strings.EqualFold(strings.TrimSpace(cancelReason), "CUSTOMER_SUPPORT") {
			return false, true
		}
		return true, false
	case "BILLING_ISSUE":
		return true, false
	default:
		return false, false
	}
}

func hasEntitlementID(entitlementIDs []string, target string) bool {
	for _, id := range entitlementIDs {
		if strings.EqualFold(strings.TrimSpace(id), target) {
			return true
		}
	}
	return false
}

func constantTimeWebhookSecretMatch(authHeader, expectedSecret string) bool {
	trimmed := strings.TrimSpace(authHeader)
	tok := trimmed
	if after, ok := strings.CutPrefix(trimmed, "Bearer "); ok {
		tok = strings.TrimSpace(after)
	}
	if len(tok) == 0 || len(tok) != len(expectedSecret) {
		return false
	}
	return subtle.ConstantTimeCompare([]byte(tok), []byte(expectedSecret)) == 1
}

func constantTimeBearerMatch(authHeader, expectedSecret string) bool {
	tok, ok := strings.CutPrefix(strings.TrimSpace(authHeader), "Bearer ")
	if !ok {
		return false
	}
	tok = strings.TrimSpace(tok)
	if len(tok) == 0 || len(tok) != len(expectedSecret) {
		return false
	}
	return subtle.ConstantTimeCompare([]byte(tok), []byte(expectedSecret)) == 1
}
