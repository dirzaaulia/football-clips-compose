import { MatchTacticsResponse, TacticsDataTier } from '@/lib/tactics-client';
import { WebPitchPlay, PitchViewMode } from './WebPitchRadar';
import { computeAttackMomentum, MomentumPoint } from './WebPitchXgHelper';

export function formatTierLabel(tier?: TacticsDataTier): string {
  if (tier === 'TIER_1_SPATIAL') return 'Live Pitch Map';
  if (tier === 'TIER_2_BOXSCORE') return 'Match Stats';
  return 'Match Summary';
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

export function computeAvailablePitchModes(
  mergedPlays: WebPitchPlay[],
  tactics: MatchTacticsResponse | null | undefined,
  hasLineups: boolean,
): PitchViewMode[] {
  const list: PitchViewMode[] = [];
  const hasSpatialShots = mergedPlays.some((p) => {
    const t = (p.type_text || p.type || '').toLowerCase();
    return (t.includes('shot') || t.includes('goal') || t.includes('attempt')) && p.x_percent != null && p.y_percent != null;
  });
  if (hasSpatialShots) list.push('SHOTS');
  if ((tactics?.heatmap_points?.length ?? 0) >= 10 || mergedPlays.filter((p) => p.x_percent != null && p.y_percent != null).length >= 10) {
    list.push('ZONES');
  }
  const homePassesOk = Boolean(
    tactics?.pass_network?.home?.available &&
      (tactics.pass_network.home.total_passes_analyzed ?? 0) >= 5 &&
      (tactics.pass_network.home.nodes?.length ?? 0) >= 3 &&
      (tactics.pass_network.home.links?.length ?? 0) >= 1,
  );
  const awayPassesOk = Boolean(
    tactics?.pass_network?.away?.available &&
      (tactics.pass_network.away.total_passes_analyzed ?? 0) >= 5 &&
      (tactics.pass_network.away.nodes?.length ?? 0) >= 3 &&
      (tactics.pass_network.away.links?.length ?? 0) >= 1,
  );
  if (homePassesOk || awayPassesOk) {
    list.push('PASSES');
  }
  const totalZoneEvents = (tactics?.zone_control?.cells ?? []).reduce((sum, c) => sum + (c.events_count || 0), 0);
  if (tactics?.zone_control?.available && totalZoneEvents >= 10) {
    list.push('CONTROL');
  }
  if (hasLineups) list.push('FORMATIONS');
  return list;
}
