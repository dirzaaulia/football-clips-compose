package domain

import "time"

// ProfileRecord models a user account stored in PostgreSQL profiles.
type ProfileRecord struct {
	ID          string `json:"id"`
	Email       string `json:"email,omitempty"`
	DisplayName string `json:"display_name,omitempty"`
	AvatarURL   string `json:"avatar_url,omitempty"`
	IsPremium   bool   `json:"is_premium"`
}

// AnalyticsEventInput models validated client analytics submitted to Go API Gateway.
type AnalyticsEventInput struct {
	EventName string `json:"event_name"`
	UserID    string `json:"user_id,omitempty"`
	DeviceID  string `json:"device_id,omitempty"`
	Platform  string `json:"platform"`
	Payload   []byte `json:"payload,omitempty"`
}

// AppCrashInput models a client crash report submitted to Go API Gateway.
type AppCrashInput struct {
	DeviceID     string `json:"device_id,omitempty"`
	AppVersion   string `json:"app_version"`
	VersionCode  int64  `json:"version_code"`
	Platform     string `json:"platform"`
	ErrorType    string `json:"error_type"`
	ErrorMessage string `json:"error_message"`
	StackTrace   string `json:"stack_trace"`
	DeviceModel  string `json:"device_model"`
	OSVersion    string `json:"os_version"`
}

// ClubFollowInput models a device subscription update for club alerts.
type ClubFollowInput struct {
	DeviceID   string `json:"device_id"`
	ClubID     int    `json:"club_id"`
	Platform   string `json:"platform"`
	AppVersion string `json:"app_version,omitempty"`
	FCMToken   string `json:"fcm_token,omitempty"`
}

// HighlightReportInput models a user highlight correction report.
type HighlightReportInput struct {
	MatchID         int64  `json:"match_id"`
	HomeTeamName    string `json:"home_team_name,omitempty"`
	AwayTeamName    string `json:"away_team_name,omitempty"`
	CompetitionName string `json:"competition_name,omitempty"`
	ReportedVideoID string `json:"reported_video_id"`
	Reason          string `json:"reason"`
	Note            string `json:"note,omitempty"`
	DeviceID        string `json:"device_id,omitempty"`
}

// AnalyticsRow models a single analytics row returned to authenticated Telemetry Ops.
type AnalyticsRow struct {
	ID        int64     `json:"id"`
	EventName string    `json:"event_name"`
	UserID    string    `json:"user_id,omitempty"`
	DeviceID  string    `json:"device_id,omitempty"`
	Platform  string    `json:"platform"`
	CreatedAt time.Time `json:"created_at"`
}

// ContactInquiryInput models a validated public contact form message.
type ContactInquiryInput struct {
	Name     string `json:"name"`
	Email    string `json:"email"`
	Category string `json:"category"`
	Message  string `json:"message"`
	IPHash   string `json:"-"`
}

// EntitlementStatus models server-verified user subscription state.
type EntitlementStatus struct {
	UserID    string    `json:"user_id"`
	Email     string    `json:"email,omitempty"`
	IsPremium bool      `json:"is_premium"`
	CheckedAt time.Time `json:"checked_at"`
}
