package gcpmonitoring

import "testing"

func TestParseDailyLimits(t *testing.T) {
	body := []byte(`{"metrics":[
	 {"metric":"youtube.googleapis.com/default","consumerQuotaLimits":[
	   {"unit":"1/min/{project}","quotaBuckets":[{"effectiveLimit":"1800000"}]},
	   {"unit":"1/d/{project}","quotaBuckets":[{"effectiveLimit":"60000"}]}]},
	 {"metric":"youtube.googleapis.com/search_list","consumerQuotaLimits":[
	   {"unit":"1/d/{project}","quotaBuckets":[{"effectiveLimit":"50000"}]}]}]}`)
	units, searches, err := ParseDailyLimits(body)
	if err != nil || units != 60000 || searches != 50000 {
		t.Fatalf("units=%d searches=%d err=%v", units, searches, err)
	}
}
