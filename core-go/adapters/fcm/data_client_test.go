package fcm

import (
	"strings"
	"testing"
)

func TestParseDeliveryData(t *testing.T) {
	body := []byte(`{"androidDeliveryData":[{"date":{"year":2026,"month":11,"day":28},
		"data":{"countMessagesAccepted":"120",
		"messageOutcomePercents":{"delivered":90,"droppedDeviceInactive":4,"droppedTtlExpired":1},
		"deliveryPerformancePercents":{"deliveredNoDelay":80,"delayedDeviceDoze":7,"delayedDeviceOffline":3}}}]}`)
	days, err := parseDeliveryData(body, "app")
	if err != nil || len(days) != 1 {
		t.Fatalf("unexpected result: %v %v", days, err)
	}
	d := days[0]
	if d.Accepted != 120 || d.DeliveredPct != 90 || d.DroppedPct != 5 || d.DelayedPct != 10 {
		t.Fatalf("bad aggregate: %+v", d)
	}
	if d.Day.Format("2006-01-02") != "2026-11-28" || strings.TrimSpace(d.AppID) != "app" {
		t.Fatalf("bad key: %+v", d)
	}
}

func TestParseDeliveryDataScalesFractions(t *testing.T) {
	body := []byte(`{"androidDeliveryData":[{"date":{"year":2026,"month":12,"day":12},
		"data":{"countMessagesAccepted":"500",
		"messageOutcomePercents":{"delivered":0.94,"droppedDeviceInactive":0.01},
		"deliveryPerformancePercents":{"delayedDeviceDoze":0.03}}}]}`)
	days, err := parseDeliveryData(body, "app")
	if err != nil || len(days) != 1 {
		t.Fatalf("unexpected result: %v %v", days, err)
	}
	d := days[0]
	if d.DeliveredPct != 94 || d.DroppedPct != 1 || d.DelayedPct != 3 {
		t.Fatalf("expected scaled percents 94/1/3, got %+v", d)
	}
}
