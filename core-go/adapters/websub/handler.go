package websub

import (
	"crypto/hmac"
	"crypto/sha1" //nolint:gosec // G505: HMAC-SHA1 is mandated by WebSub X-Hub-Signature (Google hub); SHA-256 is preferred when sent.
	"crypto/sha256"
	"encoding/hex"
	"encoding/xml"
	"hash"
	"io"
	"log/slog"
	"net/http"
	"regexp"
	"strings"
	"sync"
	"time"
)

var validTopicRx = regexp.MustCompile(`^https://www\.youtube\.com/xml/feeds/videos\.xml\?channel_id=UC[A-Za-z0-9_-]{1,40}$`)

// Notification represents a parsed YouTube push notification.
type Notification struct {
	VideoID   string
	ChannelID string
	Title     string
	Link      string
	Published time.Time
}

// OnNotificationFunc is invoked when a valid push notification is received.
type OnNotificationFunc func(n Notification)

// Handler processes YouTube WebSub (PubSubHubbub) handshakes and push events.
type Handler struct {
	logger        *slog.Logger
	secret        string
	requireSecret bool
	onNotify      OnNotificationFunc
	queue         chan Notification
	mu            sync.RWMutex
	closed        bool
	wg            sync.WaitGroup
	once          sync.Once
}

// NewHandler constructs a WebSub HTTP handler with bounded background worker pool.
func NewHandler(logger *slog.Logger, onNotify OnNotificationFunc) *Handler {
	if logger == nil {
		logger = slog.Default()
	}
	h := &Handler{
		logger:   logger,
		onNotify: onNotify,
		queue:    make(chan Notification, 64),
	}
	h.startWorkers(4)
	return h
}

// WithSecret enables HMAC signature verification on POST notifications.
func (h *Handler) WithSecret(secret string) *Handler {
	h.secret = strings.TrimSpace(secret)
	return h
}

// RequireSecret enforces mandatory HMAC signatures in production mode.
func (h *Handler) RequireSecret(required bool) *Handler {
	h.requireSecret = required
	return h
}

// Close drains queued WebSub notifications cleanly during shutdown.
func (h *Handler) Close() {
	h.once.Do(func() {
		h.mu.Lock()
		h.closed = true
		close(h.queue)
		h.mu.Unlock()
		h.wg.Wait()
	})
}

func (h *Handler) startWorkers(count int) {
	for i := 0; i < count; i++ {
		h.wg.Add(1)
		go func() {
			defer h.wg.Done()
			for n := range h.queue {
				if h.onNotify != nil {
					func() {
						defer func() {
							if r := recover(); r != nil {
								h.logger.Error("[WEBSUB_PANIC_RECOVERED]", slog.Any("panic", r), slog.String("video_id", n.VideoID))
							}
						}()
						h.onNotify(n)
					}()
				}
			}
		}()
	}
}

func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodGet:
		h.handleVerification(w, r)
	case http.MethodPost:
		h.handlePush(w, r)
	default:
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
	}
}

func (h *Handler) handleVerification(w http.ResponseWriter, r *http.Request) {
	query := r.URL.Query()
	mode := query.Get("hub.mode")
	challenge := query.Get("hub.challenge")
	topic := query.Get("hub.topic")
	if mode != "subscribe" || challenge == "" || len(challenge) > 256 || !validTopicRx.MatchString(topic) {
		h.logger.Warn("[WEBSUB] Rejected verification request", slog.String("mode", mode), slog.String("topic", topic))
		http.Error(w, "Bad Request", http.StatusBadRequest)
		return
	}
	h.logger.Info("[WEBSUB] Verification handshake confirmed",
		slog.String("mode", mode),
		slog.String("topic", topic),
	)
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.WriteHeader(http.StatusOK)
	// WebSub requires echoing hub.challenge verbatim; served as nosniff text/plain, never HTML.
	_, _ = w.Write([]byte(challenge)) //nolint:gosec // G705: see above
}

type feedPayload struct {
	XMLName xml.Name    `xml:"feed"`
	Entries []entryItem `xml:"entry"`
}

type entryItem struct {
	VideoID   string    `xml:"videoId"`
	ChannelID string    `xml:"channelId"`
	Title     string    `xml:"title"`
	Link      entryLink `xml:"link"`
	Published string    `xml:"published"`
}

type entryLink struct {
	Href string `xml:"href,attr"`
}

func (h *Handler) handlePush(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(io.LimitReader(r.Body, 1024*1024))
	if err != nil {
		h.logger.Error("[WEBSUB] Failed reading body", slog.String("err", err.Error()))
		http.Error(w, "Read error", http.StatusBadRequest)
		return
	}
	defer func() { _ = r.Body.Close() }()

	if h.requireSecret && h.secret == "" {
		h.logger.Error("[WEBSUB] Rejected notification: WEBSUB_HMAC_SECRET is required")
		http.Error(w, "Webhook secret misconfigured", http.StatusServiceUnavailable)
		return
	}
	if h.secret != "" && !verifyHubSignature(h.secret, r.Header, body) {
		h.logger.Warn("[WEBSUB] Rejected request with invalid HMAC signature")
		http.Error(w, "Invalid signature", http.StatusUnauthorized)
		return
	}

	var feed feedPayload
	if err := xml.Unmarshal(body, &feed); err != nil {
		h.logger.Error("[WEBSUB] XML unmarshal error", slog.String("err", err.Error()))
		http.Error(w, "Invalid XML", http.StatusBadRequest)
		return
	}

	w.WriteHeader(http.StatusOK)
	h.enqueueEntries(feed.Entries)
}

func (h *Handler) enqueueEntries(entries []entryItem) {
	for _, entry := range entries {
		videoID := strings.TrimSpace(entry.VideoID)
		if videoID == "" {
			continue
		}
		pubTime, _ := time.Parse(time.RFC3339, entry.Published)
		notif := Notification{
			VideoID:   videoID,
			ChannelID: strings.TrimSpace(entry.ChannelID),
			Title:     strings.TrimSpace(entry.Title),
			Link:      strings.TrimSpace(entry.Link.Href),
			Published: pubTime,
		}
		h.logger.Info("[WEBSUB] Received push notification",
			slog.String("video_id", notif.VideoID),
			slog.String("title", notif.Title),
			slog.String("channel_id", notif.ChannelID),
		)
		h.sendQueued(notif)
	}
}

func (h *Handler) sendQueued(notif Notification) {
	h.mu.RLock()
	defer h.mu.RUnlock()
	if h.closed {
		return
	}
	select {
	case h.queue <- notif:
	default:
		h.logger.Warn("[WEBSUB] Worker queue saturated, dropping notification", slog.String("video_id", notif.VideoID))
	}
}

func verifyHubSignature(secret string, headers http.Header, body []byte) bool {
	if sig256 := headers.Get("X-Hub-Signature-256"); sig256 != "" {
		return matchHMACHex(sha256.New, "sha256=", sig256, secret, body)
	}
	if sig1 := headers.Get("X-Hub-Signature"); sig1 != "" {
		return matchHMACHex(sha1.New, "sha1=", sig1, secret, body)
	}
	return false
}

func matchHMACHex(newHash func() hash.Hash, prefix, headerVal, secret string, body []byte) bool {
	hexPart, ok := strings.CutPrefix(strings.TrimSpace(headerVal), prefix)
	if !ok {
		return false
	}
	got, err := hex.DecodeString(hexPart)
	if err != nil {
		return false
	}
	mac := hmac.New(newHash, []byte(secret))
	mac.Write(body)
	return hmac.Equal(got, mac.Sum(nil))
}
