package domain

const (
	DailyTargetQuota      = 54000
	DailyHardQuotaCap     = 60000
	QuotaSafetyFloor      = 6000
	QuotaP1Reserve        = 15000
	QuotaP2Reserve        = 20000
	QuotaArchiveThreshold = 11000 // > 5,000 surplus above 6,000 safety floor
)

// QuotaBudgets represents smart daily YouTube Data API v3 quota allocation across priority tiers.
type QuotaBudgets struct {
	Remaining            int
	Usable               int
	AllowAPISearchP1     bool
	AllowAPISearchP2     bool
	AllowArchiveBackfill bool
	P3ArchiveMaxMatches  int
}

// AllocateQuotaBudgets partitions remaining daily quota across P1 (Missing/Dead), P2 (Non-Perfect Upgrades),
// and P3 (Archive Backfill season < 2026) while protecting the 6,000-unit safety floor.
func AllocateQuotaBudgets(remaining int) QuotaBudgets {
	usable := remaining - QuotaSafetyFloor
	if usable < 0 {
		usable = 0
	}
	b := QuotaBudgets{
		Remaining:        remaining,
		Usable:           usable,
		AllowAPISearchP1: usable >= 100,
		AllowAPISearchP2: usable >= 500,
	}
	if remaining > QuotaArchiveThreshold {
		b.AllowArchiveBackfill = true
		surplus := remaining - QuotaArchiveThreshold
		switch {
		case surplus >= 25000:
			b.P3ArchiveMaxMatches = 25
		case surplus >= 15000:
			b.P3ArchiveMaxMatches = 15
		case surplus >= 8000:
			b.P3ArchiveMaxMatches = 8
		default:
			b.P3ArchiveMaxMatches = 4
		}
	}
	return b
}
