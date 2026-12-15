package fcm

import (
	"context"
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

const defaultScope = "https://www.googleapis.com/auth/firebase.messaging"

type serviceAccountKey struct {
	Type        string `json:"type"`
	ProjectID   string `json:"project_id"`
	PrivateKey  string `json:"private_key"`
	ClientEmail string `json:"client_email"`
	TokenURI    string `json:"token_uri"`
}

type oauthJWTClaims struct {
	Iss   string `json:"iss"`
	Scope string `json:"scope"`
	Aud   string `json:"aud"`
	Exp   int64  `json:"exp"`
	Iat   int64  `json:"iat"`
}

// TokenProvider signs and caches Google OAuth2 bearer tokens for service accounts.
type TokenProvider struct {
	mu         sync.Mutex
	sa         *serviceAccountKey
	privKey    *rsa.PrivateKey
	cachedTok  string
	expiryTime time.Time
	httpClient *http.Client
	scopeURL   string
}

// NewTokenProvider loads a service account JSON credential file from disk.
func NewTokenProvider(credentialsPath string) (*TokenProvider, error) {
	if credentialsPath == "" {
		return nil, errors.New("credentials path is empty")
	}
	data, err := os.ReadFile(filepath.Clean(credentialsPath))
	if err != nil {
		return nil, fmt.Errorf("read credentials: %w", err)
	}
	var sa serviceAccountKey
	if err := json.Unmarshal(data, &sa); err != nil {
		return nil, fmt.Errorf("unmarshal service account: %w", err)
	}
	rsaKey, err := parseRSAPrivateKey(sa.PrivateKey)
	if err != nil {
		return nil, err
	}
	if sa.TokenURI == "" {
		sa.TokenURI = "https://oauth2.googleapis.com/token"
	}
	return &TokenProvider{
		sa:         &sa,
		privKey:    rsaKey,
		httpClient: &http.Client{Timeout: 10 * time.Second},
	}, nil
}

func parseRSAPrivateKey(rawPEM string) (*rsa.PrivateKey, error) {
	block, _ := pem.Decode([]byte(rawPEM))
	if block == nil {
		return nil, errors.New("failed to parse PEM private key")
	}
	parsedKey, err := x509.ParsePKCS8PrivateKey(block.Bytes)
	if err != nil {
		return nil, fmt.Errorf("parse pkcs8 key: %w", err)
	}
	rsaKey, ok := parsedKey.(*rsa.PrivateKey)
	if !ok {
		return nil, errors.New("private key is not RSA")
	}
	return rsaKey, nil
}

// ProjectID returns the GCP project ID associated with the service account.
func (tp *TokenProvider) ProjectID() string {
	if tp.sa == nil {
		return ""
	}
	return tp.sa.ProjectID
}

// GetAccessToken fetches or returns a cached OAuth2 access token bound to ctx.
func (tp *TokenProvider) GetAccessToken(ctx context.Context) (string, error) {
	tp.mu.Lock()
	defer tp.mu.Unlock()

	if tp.cachedTok != "" && time.Now().Before(tp.expiryTime.Add(-5*time.Minute)) {
		return tp.cachedTok, nil
	}
	jwtStr, err := tp.createSignedJWT()
	if err != nil {
		return "", err
	}

	tok, expiresIn, err := tp.exchangeJWT(ctx, jwtStr)
	if err != nil {
		return "", err
	}
	tp.cachedTok = tok
	tp.expiryTime = time.Now().Add(time.Duration(expiresIn) * time.Second)
	return tp.cachedTok, nil
}

func (tp *TokenProvider) exchangeJWT(ctx context.Context, jwtStr string) (string, int, error) {
	form := url.Values{}
	form.Set("grant_type", "urn:ietf:params:oauth:grant-type:jwt-bearer")
	form.Set("assertion", jwtStr)

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, tp.sa.TokenURI, strings.NewReader(form.Encode()))
	if err != nil {
		return "", 0, fmt.Errorf("create token req: %w", err)
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")

	resp, err := tp.httpClient.Do(req)
	if err != nil {
		return "", 0, fmt.Errorf("request token: %w", err)
	}
	defer func() { _ = resp.Body.Close() }()

	body, err := io.ReadAll(io.LimitReader(resp.Body, 64<<10))
	if err != nil {
		return "", 0, fmt.Errorf("read token response: %w", err)
	}
	if resp.StatusCode != http.StatusOK {
		return "", 0, fmt.Errorf("token endpoint returned status %d: %s", resp.StatusCode, string(body))
	}
	var res struct {
		AccessToken string `json:"access_token"`
		ExpiresIn   int    `json:"expires_in"`
	}
	if err := json.Unmarshal(body, &res); err != nil {
		return "", 0, fmt.Errorf("unmarshal token response: %w", err)
	}
	return res.AccessToken, res.ExpiresIn, nil
}

func (tp *TokenProvider) createSignedJWT() (string, error) {
	now := time.Now().UTC()
	header := base64.RawURLEncoding.EncodeToString([]byte(`{"alg":"RS256","typ":"JWT"}`))
	payloadBytes, err := json.Marshal(oauthJWTClaims{
		Iss:   tp.sa.ClientEmail,
		Scope: tp.scope(),
		Aud:   tp.sa.TokenURI,
		Exp:   now.Add(time.Hour).Unix(),
		Iat:   now.Unix(),
	})
	if err != nil {
		return "", err
	}
	signingInput := header + "." + base64.RawURLEncoding.EncodeToString(payloadBytes)
	h := sha256.New()
	h.Write([]byte(signingInput))
	sig, err := rsa.SignPKCS1v15(rand.Reader, tp.privKey, crypto.SHA256, h.Sum(nil))
	if err != nil {
		return "", fmt.Errorf("sign jwt: %w", err)
	}
	return signingInput + "." + base64.RawURLEncoding.EncodeToString(sig), nil
}

func (tp *TokenProvider) scope() string {
	if tp.scopeURL != "" {
		return tp.scopeURL
	}
	return defaultScope
}

// WithScope returns an independent provider sharing credentials with another OAuth scope.
func (tp *TokenProvider) WithScope(scopeURL string) *TokenProvider {
	return &TokenProvider{
		sa:         tp.sa,
		privKey:    tp.privKey,
		httpClient: tp.httpClient,
		scopeURL:   scopeURL,
	}
}
