package daemon

import "testing"

func TestParseBindAddrs(t *testing.T) {
	got := parseBindAddrs("127.0.0.1:8094, 172.17.0.1:8094 , ")
	if len(got) != 2 || got[0] != "127.0.0.1:8094" || got[1] != "172.17.0.1:8094" {
		t.Fatalf("unexpected addrs: %v", got)
	}
}
