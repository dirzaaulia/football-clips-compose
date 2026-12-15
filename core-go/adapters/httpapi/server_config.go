package httpapi

import (
	"log/slog"
	"time"
)

func withConfigDefaults(cfg Config) Config {
	if cfg.Logger == nil {
		cfg.Logger = slog.Default()
	}
	if cfg.BootTime.IsZero() {
		cfg.BootTime = time.Now().UTC()
	}
	if cfg.RateLimitPerMin <= 0 {
		cfg.RateLimitPerMin = 120
	}
	return cfg
}

// buildIdentityVerifiers returns the Google ID-token verifier (injected or built
// from GoogleClientID) and the Cloudflare Access verifier, either may be nil.
func buildIdentityVerifiers(cfg Config) (GoogleTokenVerifier, *jwksVerifier) {
	verifier := cfg.GoogleVerifier
	if verifier == nil && cfg.GoogleClientID != "" {
		verifier = newJWKSGoogleVerifier(cfg.GoogleClientID)
	}
	var cfVerifier *jwksVerifier
	if dom := normalizedCFAccessDomain(cfg.CFAccessTeamDomain); dom != "" {
		cfVerifier = newJWKSVerifier("https://" + dom + "/cdn-cgi/access/certs")
	}
	return verifier, cfVerifier
}
