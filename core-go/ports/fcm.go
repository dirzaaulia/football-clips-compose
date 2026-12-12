package ports

import (
	"context"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// FCMClient dispatches match and highlight push notifications.
type FCMClient interface {
	NotifyMatchEvent(ctx context.Context, match domain.Match, eventType string, homeClubID, awayClubID int) error
	NotifyHighlightLinked(ctx context.Context, match domain.Match, videoID, title string, homeClubID, awayClubID int) error
}

// FCMTopicSubscriber subscribes a client FCM token to an FCM topic.
type FCMTopicSubscriber interface {
	SubscribeTokenToTopic(ctx context.Context, fcmToken, topic string) error
}
