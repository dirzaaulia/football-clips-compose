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

	"github.com/dirzaaulia/footballclips/core-go/ports"
)

const defaultFCMBaseURL = "https://fcm.googleapis.com"

type fcmMessageEnvelope struct {
	Message fcmTopicMessage `json:"message"`
}

type fcmTopicMessage struct {
	Topic        string                 `json:"topic,omitempty"`
	Condition    string                 `json:"condition,omitempty"`
	Notification *fcmNotificationConfig `json:"notification,omitempty"`
	Data         map[string]string      `json:"data,omitempty"`
	Android      fcmAndroidConfig       `json:"android"`
	Webpush      *fcmWebpushConfig      `json:"webpush,omitempty"`
}

type fcmNotificationConfig struct {
	Title string `json:"title,omitempty"`
	Body  string `json:"body,omitempty"`
}

type fcmWebpushConfig struct {
	FcmOptions *fcmWebpushOptions `json:"fcm_options,omitempty"`
}

type fcmWebpushOptions struct {
	Link string `json:"link,omitempty"`
}

type fcmAndroidConfig struct {
	Priority string `json:"priority"`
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
	defer func() { _ = resp.Body.Close() }()

	if resp.StatusCode >= 300 {
		respBytes, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
		return resp.StatusCode, fmt.Errorf("fcm error status %d: %s", resp.StatusCode, string(respBytes))
	}
	return resp.StatusCode, nil
}

func marshalFCMMessage(topic, title, body string, data map[string]string) ([]byte, error) {
	payload := make(map[string]string, len(data)+2)
	for k, v := range data {
		payload[k] = v
	}
	payload["title"] = title
	payload["body"] = body

	msg := fcmTopicMessage{
		Data: payload,
		Android: fcmAndroidConfig{
			Priority: "high",
		},
	}
	if isCondition(topic) {
		msg.Condition = topic
	} else {
		msg.Topic = topic
	}
	if link := payload["url"]; link != "" {
		msg.Webpush = &fcmWebpushConfig{
			FcmOptions: &fcmWebpushOptions{Link: link},
		}
	}
	return json.Marshal(fcmMessageEnvelope{Message: msg})
}

// SubscribeTokenToTopic subscribes a Web/client FCM token to an FCM topic via IID batchAdd.
func (c *Client) SubscribeTokenToTopic(ctx context.Context, fcmToken, topic string) error {
	if c.tokenProvider == nil || strings.TrimSpace(fcmToken) == "" || strings.TrimSpace(topic) == "" {
		return nil
	}
	tok, err := c.tokenProvider.GetAccessToken(ctx)
	if err != nil {
		return fmt.Errorf("get access token for iid: %w", err)
	}
	body, _ := json.Marshal(map[string]any{
		"to":                  "/topics/" + strings.TrimPrefix(topic, "/topics/"),
		"registration_tokens": []string{strings.TrimSpace(fcmToken)},
	})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, "https://iid.googleapis.com/iid/v1:batchAdd", bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+tok)
	req.Header.Set("access_token_auth", "true")
	req.Header.Set("Content-Type", "application/json")
	resp, err := c.httpClient.Do(req)
	if err != nil {
		return fmt.Errorf("iid batchAdd: %w", err)
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode >= 300 {
		return fmt.Errorf("iid batchAdd status %d", resp.StatusCode)
	}
	return nil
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
