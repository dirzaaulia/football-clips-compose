package discord

import (
	"context"
	"crypto/ed25519"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

// HighlightResyncer defines the resync capability required by Discord operator interactions.
type HighlightResyncer interface {
	ResyncMatch(ctx context.Context, match domain.Match, excludedIDs []string) (*domain.MatchWaterfallTrace, error)
}

type interactionRequest struct {
	Type          int             `json:"type"`
	ApplicationID string          `json:"application_id"`
	Token         string          `json:"token"`
	Data          interactionData `json:"data"`
}

type interactionData struct {
	CustomID string `json:"custom_id"`
}

type interactionResponse struct {
	Type int                     `json:"type"`
	Data *interactionMessageData `json:"data,omitempty"`
}

type interactionMessageData struct {
	Content string `json:"content"`
}

// InteractionsHandler processes Discord Ed25519-signed interaction callbacks.
type InteractionsHandler struct {
	pubKey   ed25519.PublicKey
	client   *Client
	repo     ports.HighlightReportRepository
	resyncer HighlightResyncer
	purge    ports.CachePurger
	logger   *slog.Logger
	wg       sync.WaitGroup
}

// NewInteractionsHandler constructs an HTTP handler for Discord button interactions.
func NewInteractionsHandler(
	publicKeyHex string,
	client *Client,
	repo ports.HighlightReportRepository,
	resyncer HighlightResyncer,
	purge ports.CachePurger,
	logger *slog.Logger,
) *InteractionsHandler {
	keyBytes, err := hex.DecodeString(strings.TrimSpace(publicKeyHex))
	if err != nil || len(keyBytes) != ed25519.PublicKeySize {
		return nil
	}
	if logger == nil {
		logger = slog.Default()
	}
	return &InteractionsHandler{
		pubKey:   ed25519.PublicKey(keyBytes),
		client:   client,
		repo:     repo,
		resyncer: resyncer,
		purge:    purge,
		logger:   logger,
	}
}

// Wait blocks until all in-flight async Discord resync tasks finish.
func (h *InteractionsHandler) Wait() {
	if h != nil {
		h.wg.Wait()
	}
}

// ServeHTTP verifies Discord's Ed25519 signature and dispatches PING or button interactions.
func (h *InteractionsHandler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	body, err := io.ReadAll(io.LimitReader(r.Body, 1<<20))
	if err != nil {
		http.Error(w, "invalid body", http.StatusBadRequest)
		return
	}
	if !verifyDiscordSignature(h.pubKey, r.Header.Get("X-Signature-Timestamp"), r.Header.Get("X-Signature-Ed25519"), body) {
		http.Error(w, "invalid request signature", http.StatusUnauthorized)
		return
	}

	var req interactionRequest
	if err := json.Unmarshal(body, &req); err != nil {
		http.Error(w, "malformed json", http.StatusBadRequest)
		return
	}
	if req.Type == 1 {
		writeJSON(w, interactionResponse{Type: 1})
		return
	}
	if req.Type == 3 {
		h.handleComponent(w, r.Context(), req)
		return
	}
	writeMessageResponse(w, "Unsupported interaction type.")
}

func (h *InteractionsHandler) handleComponent(w http.ResponseWriter, ctx context.Context, req interactionRequest) {
	parts := strings.Split(req.Data.CustomID, ":")
	if len(parts) < 2 {
		writeMessageResponse(w, "Invalid action payload.")
		return
	}
	switch parts[0] {
	case "dismiss":
		h.handleDismiss(w, ctx, parts[1])
	case "resync":
		h.handleResync(w, req, parts)
	default:
		writeMessageResponse(w, "Unknown button action.")
	}
}

func (h *InteractionsHandler) handleDismiss(w http.ResponseWriter, ctx context.Context, rawReportID string) {
	reportID, err := strconv.ParseInt(rawReportID, 10, 64)
	if err != nil {
		writeMessageResponse(w, "Invalid report ID.")
		return
	}
	if err := h.repo.MarkHighlightReportResolved(ctx, reportID, "dismissed"); err != nil {
		h.logger.Warn("[REPORT_DISMISS_ERR]", slog.Int64("report_id", reportID), slog.String("err", err.Error()))
		writeMessageResponse(w, fmt.Sprintf("Failed to dismiss report #%d.", reportID))
		return
	}
	h.logger.Info("[REPORT_DISMISSED]", slog.Int64("report_id", reportID))
	writeMessageResponse(w, fmt.Sprintf("Report #%d dismissed. No resync triggered.", reportID))
}

func (h *InteractionsHandler) handleResync(w http.ResponseWriter, req interactionRequest, parts []string) {
	if len(parts) < 4 {
		writeMessageResponse(w, "Malformed resync action.")
		return
	}
	reportID, err1 := strconv.ParseInt(parts[1], 10, 64)
	matchID, err2 := strconv.ParseInt(parts[2], 10, 64)
	badVideoID := parts[3]
	if err1 != nil || err2 != nil {
		writeMessageResponse(w, "Invalid report or match ID.")
		return
	}

	writeJSON(w, interactionResponse{Type: 5})
	h.wg.Add(1)
	go func() {
		defer h.wg.Done()
		h.executeAsyncResync(req.ApplicationID, req.Token, reportID, matchID, badVideoID)
	}()
}

func (h *InteractionsHandler) executeAsyncResync(appID, token string, reportID, matchID int64, badVideoID string) {
	ctx, cancel := context.WithTimeout(context.Background(), 45*time.Second)
	defer cancel()

	summary := h.runResyncAndSummarize(ctx, reportID, matchID, badVideoID)
	if h.client != nil && appID != "" && token != "" {
		if err := h.client.EditInteractionResponse(ctx, appID, token, summary); err != nil {
			h.logger.Warn("[DISCORD_FOLLOWUP_ERR]", slog.Int64("report_id", reportID), slog.String("err", err.Error()))
		}
	}
}

func (h *InteractionsHandler) runResyncAndSummarize(ctx context.Context, reportID, matchID int64, badVideoID string) string {
	match, err := h.repo.GetMatchByID(ctx, matchID)
	if err != nil || match == nil {
		return fmt.Sprintf("Resync failed for report #%d: match %d not found.", reportID, matchID)
	}
	excluded, _ := h.repo.GetExcludedVideoIDsForMatch(ctx, matchID)
	excluded = appendUnique(excluded, badVideoID)

	trace, err := h.resyncer.ResyncMatch(ctx, *match, excluded)
	if err != nil {
		h.logger.Warn("[REPORT_RESYNC_ERR]", slog.Int64("match_id", matchID), slog.String("err", err.Error()))
		return fmt.Sprintf("Resync failed for match #%d (%s vs %s): %s", matchID, match.HomeTeamName, match.AwayTeamName, err.Error())
	}

	_ = h.repo.MarkHighlightReportResolved(ctx, reportID, "resynced")
	if trace != nil && trace.Outcome == "LINKED" && trace.LinkedVideoID != nil {
		if h.purge != nil {
			h.purge.PurgeMatchesCache(ctx)
		}
		h.logger.Info("[REPORT_RESYNC_LINKED]", slog.Int64("match_id", matchID), slog.String("new_video_id", *trace.LinkedVideoID))
		return fmt.Sprintf("Resync linked new highlight for %s vs %s: https://youtu.be/%s (excluded `%s`)",
			match.HomeTeamName, match.AwayTeamName, *trace.LinkedVideoID, badVideoID)
	}

	h.logger.Info("[REPORT_RESYNC_EMPTY]", slog.Int64("match_id", matchID), slog.String("excluded", badVideoID))
	return fmt.Sprintf("Resync completed for %s vs %s: no replacement highlight found yet (excluded `%s`).",
		match.HomeTeamName, match.AwayTeamName, badVideoID)
}

func verifyDiscordSignature(pubKey ed25519.PublicKey, timestamp, sigHex string, body []byte) bool {
	if timestamp == "" || sigHex == "" {
		return false
	}
	if tsSec, err := strconv.ParseInt(timestamp, 10, 64); err != nil {
		return false
	} else {
		age := time.Since(time.Unix(tsSec, 0))
		if age > 5*time.Minute || age < -5*time.Minute {
			return false
		}
	}
	sig, err := hex.DecodeString(sigHex)
	if err != nil || len(sig) != ed25519.SignatureSize {
		return false
	}
	msg := append([]byte(timestamp), body...)
	return ed25519.Verify(pubKey, msg, sig)
}

func appendUnique(items []string, val string) []string {
	if val == "" {
		return items
	}
	for _, item := range items {
		if item == val {
			return items
		}
	}
	return append(items, val)
}

func writeMessageResponse(w http.ResponseWriter, content string) {
	writeJSON(w, interactionResponse{
		Type: 4,
		Data: &interactionMessageData{Content: content},
	})
}

func writeJSON(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(v)
}
