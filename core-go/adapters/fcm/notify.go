package fcm

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// NotifyMatchEvent broadcasts kickoff, goal score updates, and fulltime notifications.
func (c *Client) NotifyMatchEvent(ctx context.Context, match domain.Match, eventType string, homeClubID, awayClubID int) error {
	hScore, aScore := scoreInt(match.HomeScore), scoreInt(match.AwayScore)
	dedupKey := fmt.Sprintf("%s:%d:%s:%d-%d", eventType, match.ID, match.Status, hScore, aScore)
	if !c.claimDedupKey(dedupKey) {
		return nil
	}

	title := fmt.Sprintf("%s vs %s", match.HomeTeamName, match.AwayTeamName)
	body := buildMatchEventBody(eventType, match.Status, hScore, aScore)
	data := map[string]string{
		"match_id":   fmt.Sprintf("%d", match.ID),
		"url":        fmt.Sprintf("/match/%d", match.ID),
		"event_type": eventType,
		"utc_date":   match.UTCDate.Format(time.RFC3339),
		"status":     match.Status,
		"home_team":  match.HomeTeamName,
		"away_team":  match.AwayTeamName,
		"home_id":    fmt.Sprintf("%d", homeClubID),
		"away_id":    fmt.Sprintf("%d", awayClubID),
		"score":      fmt.Sprintf("%d - %d", hScore, aScore),
	}
	if err := c.SendTopic(ctx, matchTarget(match.ID, homeClubID, awayClubID), title, body, data); err != nil {
		c.releaseDedupKey(dedupKey)
		return err
	}
	return nil
}

// NotifyHighlightLinked broadcasts when a highlight video is linked.
func (c *Client) NotifyHighlightLinked(ctx context.Context, match domain.Match, videoID, title string, homeClubID, awayClubID int) error {
	dedupKey := fmt.Sprintf("hl:%d:%s", match.ID, videoID)
	if !c.claimDedupKey(dedupKey) {
		return nil
	}

	notifTitle := fmt.Sprintf("Highlights Ready: %s vs %s", match.HomeTeamName, match.AwayTeamName)
	body := fmt.Sprintf("Watch highlights: %s", title)
	data := map[string]string{
		"match_id":         fmt.Sprintf("%d", match.ID),
		"url":              fmt.Sprintf("/match/%d", match.ID),
		"event_type":       "highlight",
		"video_id":         videoID,
		"youtube_video_id": videoID,
		"utc_date":         match.UTCDate.Format(time.RFC3339),
		"home_team":        match.HomeTeamName,
		"away_team":        match.AwayTeamName,
		"home_id":          fmt.Sprintf("%d", homeClubID),
		"away_id":          fmt.Sprintf("%d", awayClubID),
	}
	if err := c.SendTopic(ctx, matchTarget(match.ID, homeClubID, awayClubID), notifTitle, body, data); err != nil {
		c.releaseDedupKey(dedupKey)
		return err
	}
	return nil
}

func scoreInt(v *int) int {
	if v == nil {
		return 0
	}
	return *v
}

func buildMatchEventBody(eventType, status string, hScore, aScore int) string {
	switch eventType {
	case "upcoming":
		return "Kickoff in 30 minutes! Tap to follow live match updates."
	case "kickoff":
		return "Kickoff! The match is underway."
	case "score":
		return fmt.Sprintf("Score update: %d - %d", hScore, aScore)
	case "fulltime":
		return fmt.Sprintf("Full Time: %d - %d", hScore, aScore)
	default:
		return fmt.Sprintf("Match update: %s", status)
	}
}

func buildMatchTopics(matchID int64, homeClubID, awayClubID int) []string {
	var topics []string
	if homeClubID > 0 {
		topics = append(topics, fmt.Sprintf("club_%d", homeClubID))
	}
	if awayClubID > 0 {
		topics = append(topics, fmt.Sprintf("club_%d", awayClubID))
	}
	return append(topics, fmt.Sprintf("match_%d", matchID))
}

// matchTarget addresses every follower in one FCM condition, so someone following both clubs and the match
// receives a single message.
func matchTarget(matchID int64, homeClubID, awayClubID int) string {
	topics := buildMatchTopics(matchID, homeClubID, awayClubID)
	if len(topics) == 1 {
		return topics[0]
	}
	parts := make([]string, len(topics))
	for i, t := range topics {
		parts[i] = fmt.Sprintf("'%s' in topics", t)
	}
	return strings.Join(parts, " || ")
}

func isCondition(target string) bool { return strings.Contains(target, " in topics") }
