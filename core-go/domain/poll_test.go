package domain

import "testing"

func TestHashPepperedVoterAndPercentages(t *testing.T) {
	plain := HashVoterFingerprint("1.2.3.4", "dev-1")
	peppered := HashPepperedVoterFingerprint("secret-pepper", "1.2.3.4", "dev-1")
	if plain == "" || peppered == "" || plain == peppered {
		t.Fatalf("expected distinct valid hashes: plain=%q peppered=%q", plain, peppered)
	}

	total, h, d, a := ComputePollPercentages(3, 1, 2)
	if total != 6 || h != 50.0 || d != 16.7 || a != 33.3 {
		t.Fatalf("unexpected poll pcts: total=%d %.1f %.1f %.1f", total, h, d, a)
	}

	motm := ComputeMotmPercentages([]MotmCandidate{
		{PlayerID: "1", PlayerName: "Saka", Votes: 3},
		{PlayerID: "2", PlayerName: "Rice", Votes: 1},
	})
	if motm[0].Pct != 75.0 || motm[1].Pct != 25.0 {
		t.Fatalf("unexpected motm pcts: %+v", motm)
	}
}
