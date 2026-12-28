import { CandidateVerdict, MatchCycleRun } from './types';
import { ChannelLookupMap } from './mapperHelper';

export interface WaterfallTraceRow {
  event_id: number;
  timestamp: string;
  metadata: {
    match_id?: number | string;
    home_team?: string;
    away_team?: string;
    competition?: string;
    outcome?: string;
    reason?: string;
    channels_searched?: string[];
    candidates?: Array<{
      video_id: string; title: string; channel_id?: string; channel_handle?: string; channel_title?: string;
      duration_seconds?: number; watchability_pct?: number; source?: string; is_embeddable?: boolean; published_at?: string;
    }>;
    linked_video_id?: string; linked_video_title?: string; backup_video_id?: string; alt_video_ids?: string[];
    duration_ms?: number; quota_used?: number; global_watchability_pct?: number;
    ai_evaluations?: Record<string, unknown>; started_at?: string;
  };
}

function resolveTraceChannels(meta: WaterfallTraceRow['metadata'], channelLookup?: ChannelLookupMap): string[] {
  const candidateChNames: Record<string, string> = {};
  for (const c of meta.candidates || []) {
    if (c.channel_id && (c.channel_title || c.channel_handle)) {
      candidateChNames[c.channel_id] = c.channel_title || c.channel_handle || c.channel_id;
    }
  }
  return (meta.channels_searched || []).map((cid) => {
    if (channelLookup?.channelIdToName?.[cid]) return channelLookup.channelIdToName[cid];
    if (candidateChNames[cid]) return candidateChNames[cid];
    for (const b of Object.values(channelLookup?.broadcasters || {})) {
      const bChanId = (b as { channel_id?: string }).channel_id;
      if (b.handle && (b.handle === cid || bChanId === cid)) {
        return b.name ? `${b.name} (${b.handle})` : b.handle.startsWith('@') ? b.handle : `@${b.handle}`;
      }
    }
    return cid.startsWith('UC') || cid.startsWith('@') ? cid : `@${cid}`;
  });
}

function formatTraceStep4Outcome(meta: WaterfallTraceRow['metadata'], channelCount: number, isRetained: boolean, isLinked: boolean, isQuota: boolean, isCooldown: boolean): string {
  const rawReason = meta.reason || '';
  if (isRetained) return `Retained superior existing highlight (evaluation complete in ${meta.duration_ms || 0}ms)`;
  if (isLinked) return `Official highlight linked: https://youtu.be/${meta.linked_video_id}${meta.linked_video_title ? ` (${meta.linked_video_title})` : ''}`;
  if (isQuota) return 'Deferred: YouTube daily quota exhausted (awaiting reset)';
  if (isCooldown) return 'Tier cooldown guardrail active (sweep deferred)';
  if (rawReason === 'UNREACHABLE_NO_UPLOAD') return `No official upload published yet across ${channelCount} checked channels`;
  if (rawReason === 'NO_CANDIDATES') return `No matching candidates found across ${channelCount} checked channels`;
  return `No official highlight linked across ${channelCount} checked channels${rawReason ? ` (${rawReason})` : ''}`;
}

export function mapTraceToCycleRun(row: WaterfallTraceRow, channelLookup?: ChannelLookupMap): MatchCycleRun {
  const meta = row.metadata || {};
  const channels = resolveTraceChannels(meta, channelLookup);
  const candidatesList = (meta.candidates || []).map((c) => ({
    videoId: c.video_id, title: c.title, channel: c.channel_handle || c.channel_title || 'Official Channel',
    duration: c.duration_seconds, watchabilityPct: c.watchability_pct, source: c.source,
    isEmbeddable: c.is_embeddable ?? true, publishedAt: c.published_at,
  }));
  const rawOutcome = meta.outcome || 'NOT_FOUND';
  const isRetained = rawOutcome === 'RETAINED_SUPERIOR';
  const isLinked = rawOutcome === 'LINKED' || isRetained || Boolean(meta.linked_video_id);
  const isCooldown = rawOutcome === 'COOLDOWN_PROTECTED';
  const isQuota = rawOutcome === 'QUOTA_EXHAUSTED' || meta.reason === 'QUOTA_EXHAUSTED';
  const step4Outcome = formatTraceStep4Outcome(meta, channels.length, isRetained, isLinked, isQuota, isCooldown);
  return {
    cycleId: row.event_id,
    timestamp: row.timestamp ? new Date(row.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : 'Recent Run',
    step1Channels: channels.length > 0 ? channels : ['Official Competition Channels'],
    step2Candidates: candidatesList.map((c) => `${c.title} (${c.channel}) [${Math.round(c.duration || 0)}s]`),
    step3Verdicts: candidatesList.map((c, idx) => buildCandidateVerdict(c, idx, meta)),
    step4Outcome,
    outcomeVideoId: meta.linked_video_id,
    outcomeVideoUrl: meta.linked_video_id ? `https://youtu.be/${meta.linked_video_id}` : undefined,
    status: isLinked ? 'LINKED' : (isCooldown || isQuota) ? 'COOLDOWN' : 'UNLINKED',
    stoppedAtStep: isLinked ? undefined : candidatesList.length === 0 ? 2 : 3,
    stoppedReason: isLinked ? undefined : step4Outcome,
    durationMs: meta.duration_ms,
    quotaUsed: meta.quota_used,
    candidatesList,
  };
}

function resolveCandidateReason(
  c: { watchabilityPct?: number; duration?: number },
  meta: NonNullable<WaterfallTraceRow['metadata']>,
  isPrimary: boolean, isBackup: boolean, isAlt: boolean,
): string {
  if (isPrimary) return 'Selected as primary highlight';
  if (isBackup) return 'Linked as regional backup highlight';
  if (isAlt) return 'Linked as regional alternate highlight';
  if (c.duration && (c.duration < 45 || c.duration > 2400)) return `Duration out of range: ${Math.round(c.duration)}s`;
  if (c.watchabilityPct !== undefined && c.watchabilityPct < 90) return `Primary skipped (${c.watchabilityPct.toFixed(1)}% WW) — eligible for regional backup/alternate`;
  if (meta.outcome === 'RETAINED_SUPERIOR') return 'Retained superior existing highlight with higher authority/reach';
  return 'Not selected for primary link';
}

function buildCandidateVerdict(
  c: { videoId: string; title: string; channel: string; watchabilityPct?: number; duration?: number; source?: string },
  idx: number,
  meta: NonNullable<WaterfallTraceRow['metadata']>,
): CandidateVerdict {
  const isPrimary = meta.linked_video_id ? c.videoId === meta.linked_video_id : (meta.outcome === 'LINKED' && idx === 0);
  const isBackup = Boolean(meta.backup_video_id && c.videoId === meta.backup_video_id);
  const isAlt = Boolean(meta.alt_video_ids && meta.alt_video_ids.includes(c.videoId));
  return {
    candidateId: c.videoId, index: idx + 1, title: c.title, channel: c.channel,
    url: `https://youtu.be/${c.videoId}`, isAccepted: isPrimary || isBackup || isAlt,
    verdictReason: resolveCandidateReason(c, meta, isPrimary, isBackup, isAlt),
    evaluator: 'ORACLE_PIPELINE', score: Math.round(c.watchabilityPct || 0), source: c.source,
  };
}
