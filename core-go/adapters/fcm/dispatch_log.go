package fcm

import (
	"context"
	"log/slog"
	"strconv"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// recordDispatch persists a push attempt best-effort; it never blocks or fails the push.
func (c *Client) recordDispatch(topic, title, body string, data map[string]string, status int, sendErr error) {
	if c.logRepo == nil {
		return
	}
	entry := domain.FCMDispatch{
		EventType:  data["event_type"],
		Topic:      topic,
		Title:      title,
		Body:       body,
		HTTPStatus: status,
		OK:         sendErr == nil,
	}
	entry.MatchID, _ = strconv.ParseInt(data["match_id"], 10, 64)
	if idStr, ok := strings.CutPrefix(topic, "club_"); ok {
		entry.ClubID, _ = strconv.Atoi(idStr)
	}
	if sendErr != nil {
		entry.Error = sendErr.Error()
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := c.logRepo.LogFCMDispatch(ctx, entry); err != nil {
		c.logger.Warn("[FCM] dispatch log failed", slog.String("err", err.Error()))
	}
}

// alreadySent suppresses duplicate pushes across daemon restarts using the persisted dispatch log.
func (c *Client) alreadySent(ctx context.Context, topic, body string, data map[string]string) bool {
	if c.logRepo == nil {
		return false
	}
	matchID, _ := strconv.ParseInt(data["match_id"], 10, 64)
	sent, err := c.logRepo.WasDispatched(ctx, topic, data["event_type"], matchID, body)
	if err != nil {
		c.logger.Warn("[FCM] dedup check failed, sending anyway", slog.String("err", err.Error()))
		return false
	}
	if sent {
		c.logger.Debug("[FCM] duplicate suppressed", slog.String("topic", topic))
	}
	return sent
}
