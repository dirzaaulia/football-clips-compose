package httpapi

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

const sessionTokenIssuer = "footballclips-gateway"
const sessionTokenAudience = "footballclips-clients"

// GoogleClaims holds cryptographically verified claims from a Google ID token.
type GoogleClaims struct {
	Sub           string `json:"sub"`
	Email         string `json:"email"`
	EmailVerified bool   `json:"email_verified"`
	Name          string `json:"name"`
	Picture       string `json:"picture"`
	Aud           string `json:"aud"`
	Iss           string `json:"iss"`
	Exp           int64  `json:"exp"`
}

// GoogleTokenVerifier verifies a raw Google OIDC ID token.
type GoogleTokenVerifier interface {
	VerifyIDToken(ctx context.Context, rawToken string) (*GoogleClaims, error)
}

type jwksGoogleVerifier struct {
	clientID string
	jwks     *jwksVerifier
}

func newJWKSGoogleVerifier(clientID string) *jwksGoogleVerifier {
	return &jwksGoogleVerifier{
		clientID: clientID,
		jwks:     newJWKSVerifier("https://www.googleapis.com/oauth2/v3/certs"),
	}
}

func (v *jwksGoogleVerifier) VerifyIDToken(ctx context.Context, rawToken string) (*GoogleClaims, error) {
	var claims GoogleClaims
	if err := v.jwks.verifyRS256JWT(ctx, rawToken, &claims); err != nil {
		return nil, err
	}
	if err := validateGoogleClaims(claims, v.clientID); err != nil {
		return nil, err
	}
	return &claims, nil
}

func validateGoogleClaims(claims GoogleClaims, clientID string) error {
	if claims.Sub == "" || time.Now().Unix() >= claims.Exp {
		return errors.New("token expired or missing sub")
	}
	if claims.Iss != "accounts.google.com" && claims.Iss != "https://accounts.google.com" {
		return errors.New("invalid token issuer")
	}
	if clientID != "" && claims.Aud != clientID {
		return errors.New("token audience mismatch")
	}
	if claims.Email != "" && !claims.EmailVerified {
		return errors.New("email is not verified")
	}
	return nil
}

func (s *Server) handleGoogleAuth(w http.ResponseWriter, r *http.Request) {
	if s.googleVerifier == nil || len(strings.TrimSpace(s.cfg.SessionJWTSecret)) < 16 || s.cfg.Repo == nil {
		writeError(w, r, http.StatusServiceUnavailable, "AUTH_UNCONFIGURED", "google auth not configured")
		return
	}
	var body struct {
		IDToken string `json:"id_token"`
	}
	if ok := decodeLimitedJSON(w, r, 32<<10, &body); !ok {
		return
	}
	if body.IDToken == "" {
		writeError(w, r, http.StatusBadRequest, "INVALID_REQUEST", "id_token is required")
		return
	}
	claims, err := s.googleVerifier.VerifyIDToken(r.Context(), body.IDToken)
	if err != nil {
		writeError(w, r, http.StatusUnauthorized, "INVALID_ID_TOKEN", "google id token verification failed")
		return
	}
	profile, err := s.cfg.Repo.UpsertGoogleProfile(r.Context(), domain.ProfileRecord{
		ID: claims.Sub, Email: claims.Email, DisplayName: claims.Name, AvatarURL: claims.Picture,
	})
	if err != nil {
		writeError(w, r, http.StatusInternalServerError, "DB_ERROR", "failed to sync user profile")
		return
	}
	tok, err := signSessionJWT(s.cfg.SessionJWTSecret, profile.ID, profile.Email, 24*time.Hour)
	if err != nil {
		writeError(w, r, http.StatusInternalServerError, "TOKEN_ERROR", "failed to sign session")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"session_token": tok, "profile": profile})
}

func (s *Server) handleGetEntitlement(w http.ResponseWriter, r *http.Request) {
	if strings.TrimSpace(s.cfg.SessionJWTSecret) == "" || s.cfg.Repo == nil {
		writeError(w, r, http.StatusServiceUnavailable, "AUTH_UNCONFIGURED", "auth not configured")
		return
	}
	tok, ok := strings.CutPrefix(strings.TrimSpace(r.Header.Get("Authorization")), "Bearer ")
	if !ok || tok == "" {
		writeError(w, r, http.StatusUnauthorized, "UNAUTHORIZED", "missing bearer token")
		return
	}
	userID, email, err := verifySessionJWT(s.cfg.SessionJWTSecret, tok)
	if err != nil {
		writeError(w, r, http.StatusUnauthorized, "INVALID_SESSION", "invalid or expired session")
		return
	}
	prof, err := s.cfg.Repo.GetProfileByID(r.Context(), userID)
	if err != nil {
		writeError(w, r, http.StatusInternalServerError, "DB_ERROR", "failed to fetch entitlement")
		return
	}
	isPro := prof != nil && prof.IsPremium
	writeJSON(w, http.StatusOK, domain.EntitlementStatus{
		UserID: userID, Email: email, IsPremium: isPro, CheckedAt: time.Now().UTC(),
	})
}

func signSessionJWT(secret, userID, email string, ttl time.Duration) (string, error) {
	hdr := base64.RawURLEncoding.EncodeToString([]byte(`{"alg":"HS256","typ":"JWT"}`))
	payloadBytes, err := json.Marshal(struct {
		Sub   string `json:"sub"`
		Email string `json:"email,omitempty"`
		Iss   string `json:"iss"`
		Aud   string `json:"aud"`
		Exp   int64  `json:"exp"`
	}{Sub: userID, Email: email, Iss: sessionTokenIssuer, Aud: sessionTokenAudience, Exp: time.Now().Add(ttl).Unix()})
	if err != nil {
		return "", err
	}
	input := hdr + "." + base64.RawURLEncoding.EncodeToString(payloadBytes)
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(input))
	return input + "." + base64.RawURLEncoding.EncodeToString(mac.Sum(nil)), nil
}

func verifySessionJWT(secret, token string) (string, string, error) {
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return "", "", errors.New("malformed token")
	}
	var hdr struct {
		Alg string `json:"alg"`
	}
	if err := decodeJWTPart(parts[0], &hdr); err != nil || hdr.Alg != "HS256" {
		return "", "", errors.New("unsupported jwt algorithm")
	}
	sig, err := base64.RawURLEncoding.DecodeString(parts[2])
	if err != nil {
		return "", "", errors.New("invalid signature encoding")
	}
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(parts[0] + "." + parts[1]))
	if !hmac.Equal(sig, mac.Sum(nil)) {
		return "", "", errors.New("invalid session signature")
	}
	var claims struct {
		Sub   string `json:"sub"`
		Email string `json:"email"`
		Iss   string `json:"iss"`
		Aud   string `json:"aud"`
		Exp   int64  `json:"exp"`
	}
	if err := decodeJWTPart(parts[1], &claims); err != nil || claims.Sub == "" || time.Now().Unix() >= claims.Exp {
		return "", "", errors.New("expired or invalid session")
	}
	if (claims.Iss != "" && claims.Iss != sessionTokenIssuer) || (claims.Aud != "" && claims.Aud != sessionTokenAudience) {
		return "", "", errors.New("invalid session claims")
	}
	return claims.Sub, claims.Email, nil
}
