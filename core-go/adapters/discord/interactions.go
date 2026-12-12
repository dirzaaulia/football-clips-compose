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
	Content    string             `json:"content,omitempty"`
	Embeds     []discordEmbed     `json:"embeds,omitempty"`
	Components []discordActionRow `json:"components,omitempty"`
}

// InteractionsHandler processes Discord Ed25519-signed interaction callbacks.
type InteractionsHandler struct {
	pubKey   ed25519.PublicKey
	client   *Client
	repo     ports.HighlightReportRepository
	resyncer HighlightResyncer
	purge    ports.CachePurger
	logger   *slog.Logger
	baseCtx  context.Context
	wg       sync.WaitGroup
}

// WithRootContext binds background async interactions to the daemon's lifecycle context.
func (h *InteractionsHandler) WithRootContext(ctx context.Context) *InteractionsHandler {
	if ctx != nil {
		h.baseCtx = ctx
	}
	return h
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
	if report, _ := h.repo.GetHighlightReportByID(ctx, reportID); report != nil {
		dismissed := buildDismissedPayload(*report)
		writeJSON(w, interactionResponse{
			Type: 7,
			Data: &interactionMessageData{Embeds: dismissed.Embeds, Components: dismissed.Components},
		})
		return
	}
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
	writeJSON(w, interactionResponse{Type: 6})
	h.wg.Add(1)
	go func() {
		defer h.wg.Done()
		h.executeAsyncResync(req.ApplicationID, req.Token, reportID, matchID, badVideoID)
	}()
}

func (h *InteractionsHandler) executeAsyncResync(appID, token string, reportID, matchID int64, badVideoID string) {
	parent := h.baseCtx
	if parent == nil {
		parent = context.Background()
	}
	ctx, cancel := context.WithTimeout(parent, 45*time.Second)
	defer cancel()

	payload := h.runResyncAndBuildPayload(ctx, reportID, matchID, badVideoID)
	if h.client != nil && appID != "" && token != "" {
		if err := h.client.EditInteractionMessage(ctx, appID, token, payload); err != nil {
			h.logger.Warn("[DISCORD_FOLLOWUP_ERR]", slog.Int64("report_id", reportID), slog.String("err", err.Error()))
		}
	}
}

func (h *InteractionsHandler) runResyncAndBuildPayload(
	ctx context.Context,
	reportID, matchID int64,
	badVideoID string,
) discordMessagePayload {
	report := h.loadReportOrFallback(ctx, reportID, matchID, badVideoID)
	match, err := h.repo.GetMatchByID(ctx, matchID)
	if err != nil || match == nil {
		return buildResyncUpdatedPayload(report, nil, nil, []string{badVideoID}, fmt.Sprintf("match %d not found", matchID))
	}
	excluded, _ := h.repo.GetExcludedVideoIDsForMatch(ctx, matchID)
	excluded = appendUnique(excluded, badVideoID)

	trace, err := h.resyncer.ResyncMatch(ctx, *match, excluded)
	if err != nil {
		h.logger.Warn("[REPORT_RESYNC_ERR]", slog.Int64("match_id", matchID), slog.String("err", err.Error()))
		return buildResyncUpdatedPayload(report, match, trace, excluded, err.Error())
	}
	_ = h.repo.MarkHighlightReportResolved(ctx, reportID, "resynced")
	if trace != nil && (trace.Outcome == "LINKED" || trace.Outcome == "OPTIMAL_LINKED") && trace.LinkedVideoID != nil {
		if h.purge != nil {
			h.purge.PurgeMatchesCache(ctx)
		}
		h.logger.Info("[REPORT_RESYNC_LINKED]", slog.Int64("match_id", matchID), slog.String("new_video_id", *trace.LinkedVideoID))
	} else {
		h.logger.Info("[REPORT_RESYNC_EMPTY]", slog.Int64("match_id", matchID), slog.String("excluded", badVideoID))
	}
	updatedMatch, _ := h.repo.GetMatchByID(ctx, matchID)
	if updatedMatch == nil {
		updatedMatch = match
	}
	return buildResyncUpdatedPayload(report, updatedMatch, trace, excluded, "")
}

func (h *InteractionsHandler) loadReportOrFallback(ctx context.Context, reportID, matchID int64, videoID string) domain.HighlightReport {
	if report, err := h.repo.GetHighlightReportByID(ctx, reportID); err == nil && report != nil {
		return *report
	}
	return domain.HighlightReport{ID: reportID, MatchID: matchID, ReportedVideoID: videoID, CreatedAt: time.Now().UTC()}
}
