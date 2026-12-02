import { MatchTacticsResponse, TacticsDataTier } from '@/lib/tactics-client';
import { WebPitchPlay } from './WebPitchRadar';
import { computeAttackMomentum, MomentumPoint } from './WebPitchXgHelper';

export function formatTierLabel(tier?: TacticsDataTier): string {
  if (tier === 'TIER_1_SPATIAL') return 'Spatial Tier 1';
  if (tier === 'TIER_2_BOXSCORE') return 'Boxscore Tier 2';
  return 'Basic Tier 3';
}

export function mergeTacticsShotPlays(
  plays: WebPitchPlay[],
  tactics?: MatchTacticsResponse | null,
): WebPitchPlay[] {
  const serverShots: WebPitchPlay[] = (tactics?.shot_map ?? []).map((s) => ({
    id: s.id,
    clock: s.clock || `${s.minute}'`,
    type: s.is_goal ? 'Goal' : s.is_on_target ? 'Shot Saved' : s.outcome || 'Shot',
    type_text: s.is_goal ? 'Goal' : s.outcome || 'Attempt',
    text: `${s.player} (${s.outcome}, ${s.xg.toFixed(2)} xG)`,
    player: s.player,
    assist: s.assist ?? undefined,
    team_name: s.team_name,
    side: s.side,
    x_percent: s.x,
    y_percent: s.y,
    target_x: s.target_x ?? null,
    target_y: s.target_y ?? null,
    goal_position_y: s.goal_y ?? null,
    period: s.period,
    xg: s.xg,
  }));
  if (serverShots.length === 0) return plays;
  const nonShotPlays = plays.filter((p) => {
    const t = (p.type_text || p.type || '').toLowerCase();
    return !t.includes('shot') && !t.includes('goal') && !t.includes('attempt');
  });
  return [...serverShots, ...nonShotPlays];
}

export function resolvePitchMomentum(
  mergedPlays: WebPitchPlay[],
  tactics?: MatchTacticsResponse | null,
): MomentumPoint[] {
  if (tactics?.momentum_bins?.length) {
    return tactics.momentum_bins.map((b) => ({
      minute: b.minute,
      netMomentum: b.net,
      homeValue: b.home_pressure,
      awayValue: b.away_pressure,
    }));
  }
  return computeAttackMomentum(mergedPlays);
}
