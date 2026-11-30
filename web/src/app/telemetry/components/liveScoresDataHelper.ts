import { database } from '@/lib/database';
import type { TelemetryEvent } from '../types';
import type { GroupedMatchLive } from './MatchLiveCard';
import type { FixtureItem, GroupedCompetitionFixtures } from './CompetitionFixtureCard';
import { parseEventMatchDetails } from './liveScoreHelper';

export function filterLiveScoreEvents(events: TelemetryEvent[]): TelemetryEvent[] {
  return events.filter((ev) => {
    if (
      ev.code === 'EDITORIAL_SYNC' ||
      ev.event_text?.includes('EDITORIAL_SYNC') ||
      ev.event_text?.includes('[MATCH STORY]')
    ) {
      return false;
    }
    const p = (ev.pipeline || '').toLowerCase();
    const s = (ev.subsystem || '').toUpperCase();
    const txt = ev.event_text || '';
    return (
      p === 'fixtures' ||
      p === 'live_scores' ||
      s === 'LIVE_SCORES' ||
      s === 'FIXTURES' ||
      txt.includes('[LIVE SCORE]') ||
      txt.includes('[KICKOFF]') ||
      txt.includes('[GOAL]') ||
      txt.includes('[CARD]') ||
      txt.includes('[SUBSTITUTION]') ||
      txt.includes('[FULL TIME]') ||
      txt.includes('[STATUS UPDATE]') ||
      txt.includes('[REGRESSION BLOCKED]') ||
      txt.includes('[FIXTURES SYNCED]') ||
      txt.includes('[NEW FIXTURE]')
    );
  });
}

export function buildGroupedLiveMatches(matchEvents: TelemetryEvent[]): GroupedMatchLive[] {
  const map = new Map<string, TelemetryEvent[]>();
  for (const ev of matchEvents) {
    if (
      ev.event_text?.includes('[FIXTURES SYNCED]') ||
      ev.code === 'FIXTURES_SYNCED' ||
      ev.code === 'DB_UPSERT' ||
      ev.code === 'SUPPORTED_CLUBS' ||
      ev.code === 'NO_CHANGE'
    ) {
      continue;
    }
    const parsed = parseEventMatchDetails(ev);
    if (!ev.match_id && !parsed.home) continue;
    const key = ev.match_id ? String(ev.match_id) : parsed.home;
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(ev);
  }

  const result: GroupedMatchLive[] = [];
  for (const [matchId, evList] of Array.from(map.entries())) {
    let home = '';
    let away = '';
    let comp = '';
    let status = '';
    let homeScore: number | null = null;
    let awayScore: number | null = null;
    for (const ev of evList) {
      const d = parseEventMatchDetails(ev);
      if (d.home && !home) home = d.home;
      if (d.away && !away) away = d.away;
      if (d.comp && !comp) comp = d.comp;
      if (d.status && !status) status = d.status;
      if (d.homeScore !== null && homeScore === null) homeScore = d.homeScore;
      if (d.awayScore !== null && awayScore === null) awayScore = d.awayScore;
    }
    if (!home) continue;
    result.push({ matchId, home, away, competition: comp, status, homeScore, awayScore, events: evList });
  }
  return result;
}

export function buildGroupedEventFixtures(matchEvents: TelemetryEvent[]): GroupedCompetitionFixtures[] {
  const fixturesMap = new Map<string, FixtureItem>();
  for (const ev of matchEvents) {
    if (Array.isArray(ev.attributes?.fixtures)) {
      for (const item of ev.attributes.fixtures as FixtureItem[]) {
        if (item.id && !fixturesMap.has(item.id)) fixturesMap.set(item.id, item);
      }
    }
    if (ev.event_text?.includes('[NEW FIXTURE]') && ev.match_id) {
      const fId = String(ev.match_id);
      if (!fixturesMap.has(fId)) {
        fixturesMap.set(fId, {
          id: fId,
          home: String(ev.attributes?.home || 'Home'),
          away: String(ev.attributes?.away || 'Away'),
          competition: String(ev.attributes?.competition || 'League'),
          utc_date: ev.attributes?.utc_date ? String(ev.attributes.utc_date) : undefined,
          status: String(ev.attributes?.status || 'SCHEDULED'),
          round: ev.attributes?.round ? String(ev.attributes.round) : undefined,
        });
      }
    }
  }
  const compGroups = new Map<string, FixtureItem[]>();
  for (const fix of Array.from(fixturesMap.values())) {
    const comp = fix.competition || 'Supported Competition';
    if (!compGroups.has(comp)) compGroups.set(comp, []);
    compGroups.get(comp)!.push(fix);
  }
  return Array.from(compGroups.entries()).map(([competition, fixtures]) => ({ competition, fixtures }));
}

interface ScheduledMatchDto {
  id: string | number;
  home_team_name: string;
  away_team_name: string;
  competition_name?: string;
  utc_date?: string;
  status: string;
  round_name?: string;
}

export async function fetchScheduledFixturesGroups(): Promise<GroupedCompetitionFixtures[]> {
  try {
    const { data } = await database
      .from('matches')
      .select<ScheduledMatchDto[]>('id, home_team_name, away_team_name, competition_name, utc_date, status, round_name')
      .in('status', ['TIMED', 'SCHEDULED'])
      .order('utc_date', { ascending: true })
      .limit(40);
    if (!data || data.length === 0) return [];
    const compMap = new Map<string, FixtureItem[]>();
    for (const m of data) {
      const comp = m.competition_name || 'Upcoming Fixtures';
      if (!compMap.has(comp)) compMap.set(comp, []);
      compMap.get(comp)!.push({
        id: String(m.id),
        home: m.home_team_name,
        away: m.away_team_name,
        competition: comp,
        utc_date: m.utc_date,
        status: m.status,
        round: m.round_name,
      });
    }
    return Array.from(compMap.entries()).map(([competition, fixtures]) => ({ competition, fixtures }));
  } catch {
    return [];
  }
}
