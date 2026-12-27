import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { formatMatchStatus, formatShortCategory } from '@/lib/format';
import type { MatchRecord } from '@/lib/database';

vi.mock('@/components/feed/HighlightGridCard', () => ({
  default: ({ match }: { match: MatchRecord }) => <div data-testid={`match-${match.id}`}>{match.home_team_name}</div>,
}));
vi.mock('@/components/shorts/HomeShortsRail', () => ({
  default: () => null,
}));
vi.mock('@/components/ads/NativeInFeedAdCard', () => ({
  default: () => null,
}));
vi.mock('@/components/ads/AdSenseBanner', () => ({
  default: () => null,
}));

import HomeHighlightsFeed from '@/components/feed/HomeHighlightsFeed';
import CompetitionFeedRail from '@/components/feed/CompetitionFeedRail';

function makeMatches(count: number): MatchRecord[] {
  return Array.from({ length: count }, (_, i) => ({
    id: String(1000 + i),
    competition_id: 'PL',
    competition_name: 'Premier League',
    season: 2026,
    utc_date: '2026-12-26T15:00:00Z',
    status: 'FINISHED',
    home_team: `Home ${i}`,
    home_team_name: `Home ${i}`,
    away_team: `Away ${i}`,
    away_team_name: `Away ${i}`,
    home_score: 2,
    away_score: 1,
    highlight_video_id: `vid_${i}`,
  }));
}

describe('label formatting without underscores', () => {
  it('formats short categories cleanly', () => {
    expect(formatShortCategory('GOALS_SKILLS')).toBe('Goals & Skills');
    expect(formatShortCategory('MOMENTS')).toBe('Moments');
    expect(formatShortCategory('')).toBe('Fast Clip');
    expect(formatShortCategory('RAW_TEST_TAG')).toBe('Raw Test Tag');
    expect(formatShortCategory('RAW_TEST_TAG')).not.toContain('_');
  });

  it('formats match statuses cleanly', () => {
    expect(formatMatchStatus('IN_PLAY')).toBe('Live');
    expect(formatMatchStatus('LIVE')).toBe('Live');
    expect(formatMatchStatus('PAUSED')).toBe('HT');
    expect(formatMatchStatus('FINISHED')).toBe('FT');
    expect(formatMatchStatus('TIMED')).toBe('Upcoming');
    expect(formatMatchStatus('SCHEDULED')).toBe('Upcoming');
    expect(formatMatchStatus('POSTPONED')).toBe('Postponed');
    expect(formatMatchStatus('CANCELLED')).toBe('Cancelled');
  });
});

describe('zero empty ghost wrappers when ads/shorts return null', () => {
  it('renders zero empty col-span-full wrappers inside HomeHighlightsFeed', () => {
    const html = renderToStaticMarkup(
      <HomeHighlightsFeed displayedMatches={makeMatches(18)} onPlay={() => {}} />,
    );
    expect(html).not.toContain('col-span-full');
  });

  it('renders zero empty 280px ad wrappers inside CompetitionFeedRail', () => {
    const html = renderToStaticMarkup(
      <CompetitionFeedRail compId="PL" name="Premier League" matches={makeMatches(6)} onPlay={() => {}} />,
    );
    expect(html).not.toContain('flex items-stretch');
  });
});
