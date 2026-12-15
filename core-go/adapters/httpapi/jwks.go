package httpapi

import (
	"context"
	"crypto"
	"crypto/rsa"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math/big"
	"net/http"
	"strings"
	"sync"
	"time"

	"golang.org/x/sync/singleflight"
)

const jwksRefreshCooldown = 60 * time.Second

type jwksVerifier struct {
	certsURL    string
	httpClient  *http.Client
	sf          singleflight.Group
	mu          sync.RWMutex
	keys        map[string]*rsa.PublicKey
	expiresAt   time.Time
	lastRefresh time.Time
}

func newJWKSVerifier(certsURL string) *jwksVerifier {
	return &jwksVerifier{
		certsURL:   certsURL,
		httpClient: &http.Client{Timeout: 8 * time.Second},
		keys:       make(map[string]*rsa.PublicKey),
	}
}

func (v *jwksVerifier) verifyRS256JWT(ctx context.Context, rawToken string, dstClaims any) error {
	parts := strings.Split(rawToken, ".")
	if len(parts) != 3 {
		return errors.New("malformed jwt")
	}
	var hdr struct {
		Alg string `json:"alg"`
		Kid string `json:"kid"`
	}
	if err := decodeJWTPart(parts[0], &hdr); err != nil || hdr.Alg != "RS256" || hdr.Kid == "" {
		return errors.New("unsupported jwt header")
	}
	pub, err := v.getPublicKey(ctx, hdr.Kid)
	if err != nil {
		return err
	}
	if err := verifyRS256(parts[0]+"."+parts[1], parts[2], pub); err != nil {
		return err
	}
	return decodeJWTPart(parts[1], dstClaims)
}

func (v *jwksVerifier) getPublicKey(ctx context.Context, kid string) (*rsa.PublicKey, error) {
	v.mu.RLock()
	pub := v.keys[kid]
	valid := time.Now().Before(v.expiresAt)
	recent := time.Since(v.lastRefresh) < jwksRefreshCooldown
	v.mu.RUnlock()
	if pub != nil && valid {
		return pub, nil
	}
	if recent && pub == nil && valid {
		return nil, errors.New("jwks kid not found")
	}
	if _, err, _ := v.sf.Do("refresh", func() (any, error) {
		return nil, v.refreshKeys(ctx)
	}); err != nil {
		if pub != nil {
			return pub, nil
		}
		return nil, err
	}
	v.mu.RLock()
	defer v.mu.RUnlock()
	pub = v.keys[kid]
	if pub == nil {
		return nil, errors.New("jwks kid not found")
	}
	return pub, nil
}

func (v *jwksVerifier) refreshKeys(ctx context.Context) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, v.certsURL, nil)
	if err != nil {
		return err
	}
	resp, err := v.httpClient.Do(req)
	if err != nil {
		return err
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("jwks endpoint status %d", resp.StatusCode)
	}
	body, err := io.ReadAll(io.LimitReader(resp.Body, 256<<10))
	if err != nil {
		return err
	}
	var jwks struct {
		Keys []struct {
			Kty string `json:"kty"`
			Kid string `json:"kid"`
			N   string `json:"n"`
			E   string `json:"e"`
		} `json:"keys"`
	}
	if err := json.Unmarshal(body, &jwks); err != nil {
		return err
	}
	nextKeys := make(map[string]*rsa.PublicKey, len(jwks.Keys))
	for _, k := range jwks.Keys {
		if k.Kty != "" && k.Kty != "RSA" {
			continue
		}
		if pub, err := jwkToRSAPublicKey(k.N, k.E); err == nil {
			nextKeys[k.Kid] = pub
		}
	}
	if len(nextKeys) == 0 {
		return errors.New("jwks returned zero valid keys")
	}
	now := time.Now()
	v.mu.Lock()
	v.keys = nextKeys
	v.expiresAt = now.Add(time.Hour)
	v.lastRefresh = now
	v.mu.Unlock()
	return nil
}

func jwkToRSAPublicKey(nStr, eStr string) (*rsa.PublicKey, error) {
	nBytes, err := base64.RawURLEncoding.DecodeString(nStr)
	if err != nil || len(nBytes) == 0 {
		return nil, errors.New("invalid rsa modulus")
	}
	eBytes, err := base64.RawURLEncoding.DecodeString(eStr)
	if err != nil || len(eBytes) == 0 || len(eBytes) > 4 {
		return nil, errors.New("invalid rsa exponent")
	}
	e := 0
	for _, b := range eBytes {
		e = e<<8 + int(b)
	}
	if e < 3 {
		return nil, errors.New("unsafe rsa exponent")
	}
	return &rsa.PublicKey{N: new(big.Int).SetBytes(nBytes), E: e}, nil
}

func verifyRS256(signingInput, sigB64 string, pub *rsa.PublicKey) error {
	sig, err := base64.RawURLEncoding.DecodeString(sigB64)
	if err != nil {
		return err
	}
	h := sha256.Sum256([]byte(signingInput))
	return rsa.VerifyPKCS1v15(pub, crypto.SHA256, h[:], sig)
}

func decodeJWTPart(seg string, dst any) error {
	raw, err := base64.RawURLEncoding.DecodeString(seg)
	if err != nil {
		return err
	}
	return json.Unmarshal(raw, dst)
}
