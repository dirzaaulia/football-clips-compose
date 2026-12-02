import { API_GATEWAY_URL } from './site-config';
import { getWebDeviceId } from './telemetry/device-sync';

export interface MotmCandidateDto {
  player_id: string;
  player_name: string;
  votes: number;
  pct: number;
}

export interface MatchPollSummaryDto {
  match_id: number;
  home_votes: number;
  draw_votes: number;
  away_votes: number;
  total_votes: number;
  home_pct: number;
  draw_pct: number;
  away_pct: number;
  user_vote?: string | null;
  user_motm_player_id?: string | null;
  already_voted?: boolean;
  motm_candidates: MotmCandidateDto[];
}

export function emptyPollSummary(matchId: number): MatchPollSummaryDto {
  return {
    match_id: matchId,
    home_votes: 0,
    draw_votes: 0,
    away_votes: 0,
    total_votes: 0,
    home_pct: 0,
    draw_pct: 0,
    away_pct: 0,
    user_vote: null,
    user_motm_player_id: null,
    motm_candidates: [],
  };
}

export async function fetchMatchPoll(matchId: string | number): Promise<MatchPollSummaryDto | null> {
  try {
    const devId = typeof window !== 'undefined' ? getWebDeviceId() : '';
    const res = await fetch(`${API_GATEWAY_URL}/v1/matches/${matchId}/poll`, {
      headers: devId ? { 'X-Device-Id': devId } : undefined,
      signal: AbortSignal.timeout(6_000),
    });
    if (!res.ok) return null;
    return (await res.json()) as MatchPollSummaryDto;
  } catch {
    return null;
  }
}

export async function submitMatchPollVote(
  matchId: string | number,
  choice: 'home' | 'draw' | 'away',
): Promise<MatchPollSummaryDto | null> {
  try {
    const devId = typeof window !== 'undefined' ? getWebDeviceId() : 'web-anon';
    const res = await fetch(`${API_GATEWAY_URL}/v1/matches/${matchId}/poll`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Device-Id': devId },
      body: JSON.stringify({ choice, device_id: devId }),
      signal: AbortSignal.timeout(6_000),
    });
    if (!res.ok) return null;
    return (await res.json()) as MatchPollSummaryDto;
  } catch {
    return null;
  }
}

export async function submitMatchMotmVote(
  matchId: string | number,
  playerId: string,
  playerName: string,
): Promise<MatchPollSummaryDto | null> {
  try {
    const devId = typeof window !== 'undefined' ? getWebDeviceId() : 'web-anon';
    const res = await fetch(`${API_GATEWAY_URL}/v1/matches/${matchId}/motm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Device-Id': devId },
      body: JSON.stringify({ player_id: playerId, player_name: playerName, device_id: devId }),
      signal: AbortSignal.timeout(6_000),
    });
    if (!res.ok) return null;
    return (await res.json()) as MatchPollSummaryDto;
  } catch {
    return null;
  }
}
