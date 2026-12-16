import { describe, expect, it } from 'vitest';
import { hasFreshLikes } from '@/lib/shortStats';

const NOW = Date.parse('2026-12-16T12:00:00Z');

describe('hasFreshLikes', () => {
  it('shows likes refreshed within 24h', () => {
    expect(hasFreshLikes({ like_count: 311, stats_updated_at: '2026-12-16T06:00:00Z' }, NOW)).toBe(true);
  });
  it('hides stale, hidden or zero counts', () => {
    expect(hasFreshLikes({ like_count: 311, stats_updated_at: '2026-12-14T06:00:00Z' }, NOW)).toBe(false);
    expect(hasFreshLikes({ like_count: null, stats_updated_at: '2026-12-16T06:00:00Z' }, NOW)).toBe(false);
    expect(hasFreshLikes({ like_count: 0, stats_updated_at: '2026-12-16T06:00:00Z' }, NOW)).toBe(false);
    expect(hasFreshLikes({ like_count: 50, stats_updated_at: null }, NOW)).toBe(false);
  });
});
