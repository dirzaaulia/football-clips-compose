package domain

import "time"

// APIPlanTier defines commercial rate-limit and daily quota tiers.
type APIPlanTier string

const (
	PlanTierFree       APIPlanTier = "FREE"
	PlanTierPro        APIPlanTier = "PRO"
	PlanTierEnterprise APIPlanTier = "ENTERPRISE"
)

// TierDefaults returns default (rpmLimit, dailyQuota) for a given plan tier.
func TierDefaults(tier APIPlanTier) (int, int) {
	switch tier {
	case PlanTierPro:
		return 60, 10000
	case PlanTierEnterprise:
		return 300, 100000
	default:
		return 10, 100
	}
}

// APIKeyRecord models a commercial API key stored in PostgreSQL (hashed).
type APIKeyRecord struct {
	ID            string     `json:"id"`
	KeyHash       string     `json:"-"`
	KeyPrefix     string     `json:"key_prefix"`
	OwnerName     string     `json:"owner_name"`
	OwnerEmail    string     `json:"owner_email"`
	PlanTier      string     `json:"plan_tier"`
	RPMLimit      int        `json:"rpm_limit"`
	DailyQuota    int        `json:"daily_quota"`
	Status        string     `json:"status"`
	SuspendReason string     `json:"suspend_reason,omitempty"`
	AllowedIPs    []string   `json:"allowed_ips,omitempty"`
	CreatedAt     time.Time  `json:"created_at"`
	LastUsedAt    *time.Time `json:"last_used_at,omitempty"`
	ExpiresAt     *time.Time `json:"expires_at,omitempty"`
	TodayRequests int        `json:"today_requests"`
}

// APIUsageEvent captures a single commercial API request for async metering & abuse checks.
type APIUsageEvent struct {
	KeyID      string
	ClientIP   string
	IPPrefix   string
	UserAgent  string
	Method     string
	Path       string
	Query      string
	StatusCode int
	LatencyMs  int
	CreatedAt  time.Time
}

// APIAbuseEvent models an automated cheat/abuse detection alert.
type APIAbuseEvent struct {
	ID          int64          `json:"id"`
	KeyID       string         `json:"key_id"`
	KeyPrefix   string         `json:"key_prefix,omitempty"`
	OwnerName   string         `json:"owner_name,omitempty"`
	RuleCode    string         `json:"rule_code"`
	Severity    string         `json:"severity"`
	Details     map[string]any `json:"details"`
	ActionTaken string         `json:"action_taken"`
	CreatedAt   time.Time      `json:"created_at"`
	ResolvedAt  *time.Time     `json:"resolved_at,omitempty"`
}

// APIPageMeta standardizes commercial /v1/* pagination envelopes.
type APIPageMeta struct {
	Page      int    `json:"page"`
	PerPage   int    `json:"per_page"`
	Total     int    `json:"total"`
	RequestID string `json:"request_id,omitempty"`
}
