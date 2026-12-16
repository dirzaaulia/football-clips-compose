import { describe, expect, it } from 'vitest';
import { formatCountdown, formatWibClock, minutesSince, resetInstant } from './quotaFormat';

const base = { limit: 60000, remaining: 1, hits_today: 1, pt_date: '2026-12-15', hours_until_reset: 1, is_exhausted: false };

describe('quotaFormat', () => {
  it('shows the Pacific midnight reset as 15:00 WIB', () => {
    const t = resetInstant({ ...base, resets_at: '2026-12-16T08:00:00Z' }, 0);
    expect(formatWibClock(t as number)).toBe('15:00');
  });
  it('falls back to hours_until_reset when resets_at is absent', () => {
    expect(resetInstant(base, 1_000)).toBe(1_000 + 3_600_000);
    expect(resetInstant(undefined, 0)).toBeNull();
  });
  it('formats countdown and sync age', () => {
    expect(formatCountdown(95 * 60_000)).toBe('1h 35m');
    expect(minutesSince('2026-12-16T06:00:00Z', Date.parse('2026-12-16T06:12:00Z'))).toBe(12);
    expect(minutesSince(undefined, 0)).toBeNull();
  });
});
