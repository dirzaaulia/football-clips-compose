package gcpmonitoring

import "testing"

func TestParseQuotaUsage(t *testing.T) {
	body := []byte(`{"timeSeries":[
	 {"metric":{"labels":{"quota_metric":"youtube.googleapis.com/default"}},"points":[{"value":{"int64Value":"5"}},{"value":{"int64Value":"1145"}}]},
	 {"metric":{"labels":{"quota_metric":"youtube.googleapis.com/search_list"}},"points":[{"value":{"int64Value":"61"}}]},
	 {"metric":{"labels":{"quota_metric":"youtube.googleapis.com/other"}},"points":[{"value":{"int64Value":"9"}}]}]}`)
	got, err := ParseQuotaUsage(body)
	if err != nil {
		t.Fatal(err)
	}
	if got.DefaultUnits != 1150 || got.SearchCalls != 61 || got.Units() != 1150 {
		t.Fatalf("usage = %+v units=%d", got, got.Units())
	}
}

func TestParseQuotaUsageRejectsBadPoint(t *testing.T) {
	_, err := ParseQuotaUsage([]byte(`{"timeSeries":[{"metric":{"labels":{"quota_metric":"youtube.googleapis.com/default"}},"points":[{"value":{"int64Value":"x"}}]}]}`))
	if err == nil {
		t.Fatal("expected parse error")
	}
}
