package fcm

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

const defaultFCMBaseURL = "https://fcm.googleapis.com"

type fcmMessageEnvelope struct {
	Message fcmTopicMessage `json:"message"`
}

type fcmTopicMessage struct {
	Topic        string            `json:"topic"`
	Notification fcmNotification   `json:"notification"`
	Data         map[string]string `json:"data,omitempty"`
	Android      fcmAndroidConfig  `json:"android"`
}

type fcmNotification struct {
	Title string `json:"title"`
	Body  string `json:"body"`
}

type fcmAndroidConfig struct {
	Priority     string                 `json:"priority"`
	Notification fcmAndroidNotification `json:"notification"`
}

type fcmAndroidNotification struct {
	ChannelID string `json:"channel_id"`
	Icon      string `json:"icon"`
	Color     string `json:"color"`
}

// Client dispatches topic-based push notifications via FCM v1.
type Client struct {
	baseURL       string
	tokenProvider *TokenProvider
	repo          ports.TelemetryRepository
	logger        *slog.Logger
	logRepo       ports.FCMLogRepository
	httpClient    *http.Client
	dedupMu       sync.Mutex
	sentKeys      map[string]time.Time
}

// NewClient constructs a topic push client with bounded deduplication.
func NewClient(tp *TokenProvider, repo ports.TelemetryRepository, logger *slog.Logger) *Client {
	if logger == nil {
		logger = slog.Default()
	}
	return &Client{
		baseURL:       defaultFCMBaseURL,
		tokenProvider: tp,
		repo:          repo,
		logger:        logger,
		httpClient:    &http.Client{Timeout: 10 * time.Second},
		sentKeys:      make(map[string]time.Time),
	}
}

// WithBaseURL overrides the FCM endpoint (used for hermetic tests).
func (c *Client) WithBaseURL(baseURL string) *Client {
	if strings.TrimSpace(baseURL) != "" {
		c.baseURL = strings.TrimRight(baseURL, "/")
	}
	return c
}

// WithDispatchLog enables persistence of every push attempt.
func (c *Client) WithDispatchLog(logRepo ports.FCMLogRepository) *Client {
	c.logRepo = logRepo
	return c
}

// SendTopic sends an alert payload to an FCM topic.
func (c *Client) SendTopic(ctx context.Context, topic, title, body string, data map[string]string) error {
	if c.tokenProvider == nil {
		c.logger.Debug("[FCM] Token provider not configured, skipping send", slog.String("topic", topic))
		return nil
	}
	sendCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 15*time.Second)
	defer cancel()
	if c.alreadySent(sendCtx, topic, body, data) {
		return nil
	}
	status, err := c.postTopic(sendCtx, topic, title, body, data)
	c.recordDispatch(topic, title, body, data, status, err)
	if err != nil {
		return err
	}
	c.logger.Info("[FCM] Sent topic alert", slog.String("topic", topic), slog.String("title", title))
	return nil
}

func (c *Client) postTopic(ctx context.Context, topic, title, body string, data map[string]string) (int, error) {
	tok, err := c.tokenProvider.GetAccessToken(ctx)
	if err != nil {
		return 0, fmt.Errorf("get access token: %w", err)
	}

	endpoint := fmt.Sprintf("%s/v1/projects/%s/messages:send", c.baseURL, c.tokenProvider.ProjectID())
	b, err := marshalFCMMessage(topic, title, body, data)
	if err != nil {
		return 0, fmt.Errorf("marshal fcm payload: %w", err)
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(b))
	if err != nil {
		return 0, err
	}
	req.Header.Set("Authorization", "Bearer "+tok)
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return 0, fmt.Errorf("dispatch fcm: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode >= 300 {
		respBytes, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
		return resp.StatusCode, fmt.Errorf("fcm error status %d: %s", resp.StatusCode, string(respBytes))
	}
	return resp.StatusCode, nil
}

func marshalFCMMessage(topic, title, body string, data map[string]string) ([]byte, error) {
	return json.Marshal(fcmMessageEnvelope{
		Message: fcmTopicMessage{
			Topic:        topic,
			Notification: fcmNotification{Title: title, Body: body},
			Data:         data,
			Android: fcmAndroidConfig{
				Priority: "high",
				Notification: fcmAndroidNotification{
					ChannelID: "fc_channel_live_scores",
					Icon:      "ic_notification",
					Color:     "#00E5FF",
				},
			},
		},
	})
}

func (c *Client) claimDedupKey(key string) bool {
	now := time.Now()
	c.dedupMu.Lock()
	defer c.dedupMu.Unlock()
	if len(c.sentKeys) > 1000 {
		for k, exp := range c.sentKeys {
			if now.After(exp) {
				delete(c.sentKeys, k)
			}
		}
	}
	if exp, exists := c.sentKeys[key]; exists && now.Before(exp) {
		return false
	}
	c.sentKeys[key] = now.Add(24 * time.Hour)
	return true
}

// NotifyMatchEvent broadcasts kickoff, goal score updates, and fulltime notifications.
func (c *Client) NotifyMatchEvent(ctx context.Context, match domain.Match, eventType string, homeClubID, awayClubID int) error {
	hScore, aScore := scoreInt(match.HomeScore), scoreInt(match.AwayScore)
	dedupKey := fmt.Sprintf("%s:%d:%s:%d-%d", eventType, match.ID, match.Status, hScore, aScore)
	if !c.claimDedupKey(dedupKey) {
		return nil
	}

	title := fmt.Sprintf("%s vs %s", match.HomeTeamName, match.AwayTeamName)
	body := buildMatchEventBody(eventType, match.Status, hScore, aScore)
	data := map[string]string{
		"match_id":   fmt.Sprintf("%d", match.ID),
		"event_type": eventType,
		"utc_date":   match.UTCDate.Format(time.RFC3339),
		"status":     match.Status,
		"home_team":  match.HomeTeamName,
		"away_team":  match.AwayTeamName,
		"home_id":    fmt.Sprintf("%d", homeClubID),
		"away_id":    fmt.Sprintf("%d", awayClubID),
		"score":      fmt.Sprintf("%d - %d", hScore, aScore),
	}
	for _, topic := range buildMatchTopics(match.ID, homeClubID, awayClubID) {
		_ = c.SendTopic(ctx, topic, title, body, data)
	}
	return nil
}

// NotifyHighlightLinked broadcasts when an official highlight video is linked.
func (c *Client) NotifyHighlightLinked(ctx context.Context, match domain.Match, videoID, title string, homeClubID, awayClubID int) error {
	dedupKey := fmt.Sprintf("hl:%d:%s", match.ID, videoID)
	if !c.claimDedupKey(dedupKey) {
		return nil
	}

	notifTitle := fmt.Sprintf("Official Highlights: %s vs %s", match.HomeTeamName, match.AwayTeamName)
	body := fmt.Sprintf("Highlights ready: %s", title)
	data := map[string]string{
		"match_id":         fmt.Sprintf("%d", match.ID),
		"event_type":       "highlight",
		"video_id":         videoID,
		"youtube_video_id": videoID,
		"utc_date":         match.UTCDate.Format(time.RFC3339),
		"home_team":        match.HomeTeamName,
		"away_team":        match.AwayTeamName,
		"home_id":          fmt.Sprintf("%d", homeClubID),
		"away_id":          fmt.Sprintf("%d", awayClubID),
	}
	for _, topic := range buildMatchTopics(match.ID, homeClubID, awayClubID) {
		_ = c.SendTopic(ctx, topic, notifTitle, body, data)
	}
	return nil
}

func scoreInt(v *int) int {
	if v == nil {
		return 0
	}
	return *v
}

func buildMatchEventBody(eventType, status string, hScore, aScore int) string {
	switch eventType {
	case "kickoff":
		return "Kickoff! The match is underway."
	case "score":
		return fmt.Sprintf("Score update: %d - %d", hScore, aScore)
	case "fulltime":
		return fmt.Sprintf("Full Time: %d - %d", hScore, aScore)
	default:
		return fmt.Sprintf("Match update: %s", status)
	}
}

func buildMatchTopics(matchID int64, homeClubID, awayClubID int) []string {
	var topics []string
	if homeClubID > 0 {
		topics = append(topics, fmt.Sprintf("club_%d", homeClubID))
	}
	if awayClubID > 0 {
		topics = append(topics, fmt.Sprintf("club_%d", awayClubID))
	}
	return append(topics, fmt.Sprintf("match_%d", matchID))
}
