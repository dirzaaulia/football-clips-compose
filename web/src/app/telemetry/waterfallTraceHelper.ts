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
      video_id: string;
      title: string;
      channel_id?: string;
      channel_handle?: string;
      channel_title?: string;
      duration_seconds?: number;
      watchability_pct?: number;
      source?: string;
      is_embeddable?: boolean;
      published_at?: string;
    }>;
    linked_video_id?: string;
    linked_video_title?: string;
    backup_video_id?: string;
    alt_video_ids?: string[];
    duration_ms?: number;
    quota_used?: number;
    global_watchability_pct?: number;
    ai_evaluations?: Record<string, unknown>;
    started_at?: string;
  };
}

export function mapTraceToCycleRun(
  row: WaterfallTraceRow,
  channelLookup?: ChannelLookupMap,
): MatchCycleRun {
  const meta = row.metadata || {};
  const candidateChNames: Record<string, string> = {};
  for (const c of (meta.candidates || [])) {
    if (c.channel_id && (c.channel_title || c.channel_handle)) {
      candidateChNames[c.channel_id] = c.channel_title || c.channel_handle || c.channel_id;
    }
  }

  const channels = (meta.channels_searched || []).map((cid) => {
    if (channelLookup?.channelIdToName?.[cid]) return channelLookup.channelIdToName[cid];
    if (candidateChNames[cid]) return candidateChNames[cid];
    if (channelLookup?.broadcasters) {
      for (const b of Object.values(channelLookup.broadcasters)) {
        const bChanId = (b as { channel_id?: string }).channel_id;
        if (b.handle && (b.handle === cid || bChanId === cid)) {
          return b.name ? `${b.name} (${b.handle})` : b.handle.startsWith('@') ? b.handle : `@${b.handle}`;
        }
      }
    }
    return cid.startsWith('UC') ? cid : cid.startsWith('@') ? cid : `@${cid}`;
  });

  const candidatesList = (meta.candidates || []).map((c) => ({
    videoId: c.video_id,
    title: c.title,
    channel: c.channel_handle || c.channel_title || 'Official Channel',
    duration: c.duration_seconds,
    watchabilityPct: c.watchability_pct,
    source: c.source,
    isEmbeddable: c.is_embeddable ?? true,
    publishedAt: c.published_at,
  }));

  const step2Candidates = candidatesList.map(
    (c) => `${c.title} (${c.channel}) [${Math.round(c.duration || 0)}s]`,
  );

  const verdicts: CandidateVerdict[] = candidatesList.map((c, idx) =>
    buildCandidateVerdict(c, idx, meta),
  );

  const rawOutcome = meta.outcome || 'NOT_FOUND';
  const rawReason = meta.reason || '';
  const isRetained = rawOutcome === 'RETAINED_SUPERIOR';
  const isLinked = rawOutcome === 'LINKED' || isRetained || Boolean(meta.linked_video_id);
  const isCooldown = rawOutcome === 'COOLDOWN_PROTECTED';
  const isQuota = rawOutcome === 'QUOTA_EXHAUSTED' || rawReason === 'QUOTA_EXHAUSTED';
  const status: MatchCycleRun['status'] = isLinked ? 'LINKED' : (isCooldown || isQuota) ? 'COOLDOWN' : 'UNLINKED';

  let step4Outcome = '';
  if (isRetained) {
    step4Outcome = `Retained superior existing highlight (evaluation complete in ${meta.duration_ms || 0}ms)`;
  } else if (isLinked) {
    step4Outcome = `Official highlight linked: https://youtu.be/${meta.linked_video_id}${meta.linked_video_title ? ` (${meta.linked_video_title})` : ''}`;
  } else if (isQuota) {
    step4Outcome = 'Deferred: YouTube daily quota exhausted (awaiting reset)';
  } else if (isCooldown) {
    step4Outcome = 'Tier cooldown guardrail active (sweep deferred)';
  } else if (rawReason === 'UNREACHABLE_NO_UPLOAD') {
    step4Outcome = `No official upload published yet across ${channels.length} checked channels`;
  } else if (rawReason === 'NO_CANDIDATES') {
    step4Outcome = `No matching candidates found across ${channels.length} checked channels`;
  } else {
    step4Outcome = `No official highlight linked across ${channels.length} checked channels${rawReason ? ` (${rawReason})` : ''}`;
  }

  const stoppedAtStep: 1 | 2 | 3 | 4 | undefined = isLinked
    ? undefined
    : candidatesList.length === 0 ? 2 : 3;

  return {
    cycleId: row.event_id,
    timestamp: row.timestamp ? new Date(row.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : 'Recent Run',
    step1Channels: channels.length > 0 ? channels : ['Official Competition Channels'],
    step2Candidates,
    step3Verdicts: verdicts,
    step4Outcome,
    outcomeVideoId: meta.linked_video_id,
    outcomeVideoUrl: meta.linked_video_id ? `https://youtu.be/${meta.linked_video_id}` : undefined,
    status,
    stoppedAtStep,
    stoppedReason: isLinked ? undefined : step4Outcome,
    durationMs: meta.duration_ms,
    quotaUsed: meta.quota_used,
    candidatesList,
  };
}

function buildCandidateVerdict(
  c: {
    videoId: string;
    title: string;
    channel: string;
    watchabilityPct?: number;
    duration?: number;
    source?: string;
  },
  idx: number,
  meta: NonNullable<WaterfallTraceRow['metadata']>,
): CandidateVerdict {
  const isPrimary = meta.linked_video_id
    ? c.videoId === meta.linked_video_id
    : (meta.outcome === 'LINKED' && idx === 0);
  const isBackup = Boolean(meta.backup_video_id && c.videoId === meta.backup_video_id);
  const isAlt = Boolean(meta.alt_video_ids && meta.alt_video_ids.includes(c.videoId));
  const isAccepted = isPrimary || isBackup || isAlt;
  let reason = isPrimary
    ? 'Selected as primary highlight'
    : isBackup
    ? 'Linked as regional backup highlight'
    : isAlt
    ? 'Linked as regional alternate highlight'
    : 'Not selected for primary link';
  if (!isAccepted) {
    if (c.duration && (c.duration < 45 || c.duration > 2400)) {
      reason = `Duration out of range: ${Math.round(c.duration)}s`;
    } else if (c.watchabilityPct !== undefined && c.watchabilityPct < 90) {
      reason = `Primary skipped (${c.watchabilityPct.toFixed(1)}% WW) — eligible for regional backup/alternate`;
    } else if (meta.outcome === 'RETAINED_SUPERIOR') {
      reason = 'Retained superior existing highlight with higher authority/reach';
    }
  }
  return {
    candidateId: c.videoId,
    index: idx + 1,
    title: c.title,
    channel: c.channel,
    url: `https://youtu.be/${c.videoId}`,
    isAccepted,
    verdictReason: reason,
    evaluator: 'ORACLE_PIPELINE',
    score: Math.round(c.watchabilityPct || 0),
    source: c.source,
  };
}
