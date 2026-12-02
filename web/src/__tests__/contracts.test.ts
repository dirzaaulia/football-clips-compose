import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { normalizeMatch } from '@/lib/database';
import type { StandingRecord } from '@/lib/database';
import type { CrashReportPayload, EntitlementGatewayResponse } from '@/lib/api-gateway';
import type { MatchWaterfall } from '@/app/telemetry/types';
import type { MatchTacticsResponse } from '@/lib/tactics-client';
import type { MatchPollSummaryDto } from '@/lib/poll-client';

function readJson<T>(dir: 'contracts' | 'fixtures', name: string): T {
  const base = path.resolve(__dirname, '..', '..', '..', 'openspec', 'specs', 'contracts');
  const fullPath = dir === 'fixtures' ? path.join(base, 'fixtures', name) : path.join(base, name);
  return JSON.parse(fs.readFileSync(fullPath, 'utf-8')) as T;
}

describe('OpenSpec Frozen Contract Fixtures', () => {
  it('validates all required fields on match.json against MatchRecord normalization', () => {
    const schema = readJson<{ required: string[] }>('contracts', 'match.schema.json');
    const raw = readJson<Record<string, unknown>>('fixtures', 'match.json');
    for (const key of schema.required) {
      expect(raw[key]).toBeDefined();
    }
    const normalized = normalizeMatch(raw);
    expect(normalized.id).toBe('401841330');
    expect(normalized.home_team_name).toBe('Arsenal');
    expect(normalized.away_team_name).toBe('Chelsea');
  });

  it('validates standing, club, competition, short, gateway, and telemetry fixtures against schemas', () => {
    const pairs: Array<[string, string]> = [
      ['standing.schema.json', 'standing.json'],
      ['club.schema.json', 'club.json'],
      ['competition.schema.json', 'competition.json'],
      ['short.schema.json', 'short.json'],
      ['gateway-api.schema.json', 'gateway-api.json'],
      ['telemetry-waterfall.schema.json', 'telemetry-waterfall.json'],
    ];
    for (const [schemaFile, fixtureFile] of pairs) {
      const schema = readJson<{ required: string[] }>('contracts', schemaFile);
      const fixture = readJson<Record<string, unknown>>('fixtures', fixtureFile);
      for (const key of schema.required) {
        expect(fixture[key], `${fixtureFile} missing ${key}`).toBeDefined();
      }
    }

    const standing = readJson<StandingRecord>('fixtures', 'standing.json');
    expect(standing.points).toBe(32);

    const gateway = readJson<{ app_crash: CrashReportPayload; entitlement_status: EntitlementGatewayResponse }>(
      'fixtures',
      'gateway-api.json',
    );
    expect(gateway.app_crash.version_code).toBeGreaterThan(0);
    expect(gateway.entitlement_status.is_premium).toBe(true);

    const trace = readJson<MatchWaterfall & { match_id?: number }>('fixtures', 'telemetry-waterfall.json');
    expect(trace.match_id).toBe(401841330);

    const tacticsSchema = readJson<{ required: string[] }>('contracts', 'match-tactics.schema.json');
    const tactics = readJson<MatchTacticsResponse>('fixtures', 'match-tactics.json');
    for (const key of tacticsSchema.required) {
      expect((tactics as unknown as Record<string, unknown>)[key], `match-tactics missing ${key}`).toBeDefined();
    }
    expect(tactics.data_tier).toBe('TIER_1_SPATIAL');
    expect(tactics.shot_map.length).toBeGreaterThan(0);
    expect(tactics.pass_network.home.available).toBe(true);

    const pollSchema = readJson<{ required: string[] }>('contracts', 'match-poll.schema.json');
    const poll = readJson<MatchPollSummaryDto>('fixtures', 'match-poll.json');
    for (const key of pollSchema.required) {
      expect((poll as unknown as Record<string, unknown>)[key], `match-poll missing ${key}`).toBeDefined();
    }
    expect(poll.total_votes).toBe(1000);
    expect(poll.motm_candidates[0].player_name).toBe('Bukayo Saka');
  });
});
