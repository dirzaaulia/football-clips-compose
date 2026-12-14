package affiliate

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strings"
	"sync"
	"time"
)

type cachedDeeplink struct {
	link      string
	expiresAt time.Time
}

// InvolveAsiaClient optionally generates SEA Shopee/Tokopedia/Lazada deeplinks via Involve Asia REST API.
type InvolveAsiaClient struct {
	baseURL    string
	apiKey     string
	apiSecret  string
	httpClient *http.Client
	mu         sync.RWMutex
	token      string
	tokenExp   time.Time
	cache      map[string]cachedDeeplink
}

// NewInvolveAsiaFromEnv configures an InvolveAsiaClient when env credentials are present.
func NewInvolveAsiaFromEnv() *InvolveAsiaClient {
	key := strings.TrimSpace(os.Getenv("INVOLVE_ASIA_API_KEY"))
	secret := strings.TrimSpace(os.Getenv("INVOLVE_ASIA_API_SECRET"))
	if key == "" || secret == "" {
		return nil
	}
	base := strings.TrimSpace(os.Getenv("INVOLVE_ASIA_API_URL"))
	if base == "" {
		base = "https://api.involve.asia/api"
	}
	return &InvolveAsiaClient{
		baseURL:    strings.TrimRight(base, "/"),
		apiKey:     key,
		apiSecret:  secret,
		httpClient: &http.Client{Timeout: 6 * time.Second},
		cache:      make(map[string]cachedDeeplink),
	}
}

// GenerateDeeplink converts a raw store URL into a tracked Involve Asia link cached for 24h.
func (c *InvolveAsiaClient) GenerateDeeplink(ctx context.Context, countryCode, originURL string) (string, error) {
	if c == nil || c.apiKey == "" || strings.TrimSpace(originURL) == "" {
		return "", nil
	}
	key := strings.ToUpper(countryCode) + "|" + originURL
	c.mu.RLock()
	if hit, ok := c.cache[key]; ok && time.Now().Before(hit.expiresAt) {
		c.mu.RUnlock()
		return hit.link, nil
	}
	c.mu.RUnlock()

	tok, err := c.ensureToken(ctx)
	if err != nil {
		return "", err
	}
	link, status, err := c.requestDeeplink(ctx, tok, originURL)
	if status == http.StatusUnauthorized {
		c.mu.Lock()
		c.token = ""
		c.tokenExp = time.Time{}
		c.mu.Unlock()
		if tok, err = c.ensureToken(ctx); err != nil {
			return "", err
		}
		link, _, err = c.requestDeeplink(ctx, tok, originURL)
	}
	if err != nil || link == "" {
		return "", err
	}
	c.mu.Lock()
	if len(c.cache) > 512 {
		c.cache = make(map[string]cachedDeeplink)
	}
	c.cache[key] = cachedDeeplink{link: link, expiresAt: time.Now().Add(24 * time.Hour)}
	c.mu.Unlock()
	return link, nil
}

func (c *InvolveAsiaClient) ensureToken(ctx context.Context) (string, error) {
	c.mu.RLock()
	if c.token != "" && time.Now().Before(c.tokenExp) {
		tok := c.token
		c.mu.RUnlock()
		return tok, nil
	}
	c.mu.RUnlock()

	form := url.Values{"key": {c.apiKey}, "secret": {c.apiSecret}}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.baseURL+"/authenticate", strings.NewReader(form.Encode()))
	if err != nil {
		return "", err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	resp, err := c.httpClient.Do(req)
	if err != nil {
		return "", err
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("involve asia auth http %d", resp.StatusCode)
	}
	var out struct {
		Data struct {
			Token string `json:"token"`
		} `json:"data"`
	}
	if err := json.NewDecoder(io.LimitReader(resp.Body, 64<<10)).Decode(&out); err != nil {
		return "", err
	}
	if out.Data.Token == "" {
		return "", fmt.Errorf("empty involve asia token")
	}
	c.mu.Lock()
	c.token = out.Data.Token
	c.tokenExp = time.Now().Add(45 * time.Minute)
	c.mu.Unlock()
	return out.Data.Token, nil
}

func (c *InvolveAsiaClient) requestDeeplink(ctx context.Context, token, originURL string) (string, int, error) {
	body, _ := json.Marshal(map[string]string{"url": originURL})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.baseURL+"/deeplink/generate", bytes.NewReader(body))
	if err != nil {
		return "", 0, err
	}
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Content-Type", "application/json")
	resp, err := c.httpClient.Do(req)
	if err != nil {
		return "", 0, err
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		return "", resp.StatusCode, fmt.Errorf("involve asia deeplink http %d", resp.StatusCode)
	}
	var out struct {
		Data struct {
			TrackingLink string `json:"tracking_link"`
		} `json:"data"`
	}
	if err := json.NewDecoder(io.LimitReader(resp.Body, 64<<10)).Decode(&out); err != nil {
		return "", resp.StatusCode, err
	}
	return out.Data.TrackingLink, resp.StatusCode, nil
}
