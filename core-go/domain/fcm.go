package domain

import "time"

// FCMDispatch is one topic push attempt recorded for the Telemetry Hub.
type FCMDispatch struct {
	EventType  string
	Topic      string
	Title      string
	Body       string
	MatchID    int64
	ClubID     int
	HTTPStatus int
	OK         bool
	Error      string
}

// FCMDeliveryDay is one daily aggregate returned by the FCM Data API.
type FCMDeliveryDay struct {
	Day          time.Time
	AppID        string
	Accepted     int64
	DeliveredPct float64
	DelayedPct   float64
	DroppedPct   float64
}
