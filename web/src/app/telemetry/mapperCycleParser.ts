import { CandidateVerdict, MatchCycleRun, ScannedVideo, TelemetryEvent } from './types';

export function parseCandidateVerdict(text: string, index: number): CandidateVerdict | null {
  const isAccepted = text.includes('[ACCEPTED]');
  const isRejected = text.includes('[REJECTED]');
  if (!isAccepted && !isRejected) return null;

  const titleMatch = text.match(/'([^']+)'/);
  const channelMatch = text.match(/\(([^)]+)\)/);
  const urlMatch = text.match(/->\s*(https:\/\/youtu\.be\/[a-zA-Z0-9_-]{11})/);
  const url = urlMatch ? urlMatch[1] : '';
  const candidateId = url ? url.substring(url.lastIndexOf('/') + 1) : `cand-${index}`;
  const verdictReason = text.includes('| Verdict: ')
    ? text.split('| Verdict: ')[1].trim()
    : isAccepted
      ? 'Accepted by AI evaluation'
      : 'Not selected';

  return {
    candidateId,
    index,
    title: titleMatch ? titleMatch[1] : 'Candidate Video',
    channel: channelMatch ? channelMatch[1] : 'Official Channel',
    url,
    isAccepted,
    verdictReason,
    evaluator: isAccepted ? 'AI Evaluator' : 'Scorer',
    score: isAccepted ? 100 : 0,
  };
}

export function extractTimestampFromText(text: string, fallback?: string): string {
  const match = text.match(/\[(\d{2}:\d{2}:\d{2}\s*WIB)\]/);
  if (match) return match[1];
  if (fallback) {
    try {
      return new Date(fallback).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jakarta' }) + ' WIB';
    } catch {
      return fallback;
    }
  }
  return '';
}

export function processCycleEvents(events: TelemetryEvent[], cycleId?: number): MatchCycleRun {
  const step1Channels: string[] = [];
  const seenChannels = new Set<string>();
  const step2Candidates: string[] = [];
  const step3Verdicts: CandidateVerdict[] = [];
  let outcomeId: string | undefined;
  let outcomeUrl: string | undefined;
  let outcomeReason = '';
  let timestamp = '';
  let query: string | undefined;
  const scannedUploads: Record<string, ScannedVideo[]> = {};

  for (const ev of events) {
    const text = ev.event_text || '';
    const code = ev.code || '';
    const detail = text.replace(/^(\[[^\]]+\]\s*)+/, '').trim();
    if (!timestamp) timestamp = extractTimestampFromText(text, ev.created_at);

    if (ev.attributes?.scanned_videos && Array.isArray(ev.attributes.scanned_videos)) {
      const rawCh = String(ev.attributes.channel || ev.attributes.channel_handle || '').trim();
      const rawQuery = String(ev.attributes.query || '').trim();
      if (rawCh) {
        const chKey = rawCh.startsWith('@') ? rawCh : `@${rawCh}`;
        scannedUploads[chKey] = ev.attributes.scanned_videos as ScannedVideo[];
      } else if (rawQuery || code === 'API_GENERAL_SEARCH') {
        const qKey = rawQuery ? `API Search: '${rawQuery}'` : 'API Direct Search';
        scannedUploads[qKey] = ev.attributes.scanned_videos as ScannedVideo[];
      }
    }

    if (text.includes('Searching official') || text.includes('CHANNEL_SCAN') || text.includes('Checking channel')) {
      if (!seenChannels.has(detail)) {
        seenChannels.add(detail);
        step1Channels.push(detail);
      }
    } else if (text.includes('CANDIDATE_ACCEPTED') || text.includes('CANDIDATE_REJECTED')) {
      const v = parseCandidateVerdict(text, step3Verdicts.length + 1);
      if (v && !step3Verdicts.some((ex) => ex.candidateId === v.candidateId)) step3Verdicts.push(v);
    } else if (
      text.includes('CANDIDATE') ||
      text.includes('DISCOVERY') ||
      text.includes('API SEARCH') ||
      text.includes('API PLAYLIST') ||
      code === 'CANDIDATE_ITEM' ||
      code === 'RSS_DISCOVERY'
    ) {
      const cleanCand = text.trim();
      const isSummaryLine =
        text.includes('Scanned') || text.includes('Fetched') || text.includes('quota units');
      if (!isSummaryLine && !step2Candidates.includes(cleanCand)) {
        step2Candidates.push(cleanCand);
      }
      const qm = text.match(/Querying YouTube Data API:\s*'(.+?)'\s+for channel/i) || text.match(/'([^']+)'/);
      if (qm && text.includes('Querying YouTube')) query = qm[1];
    } else if (code === 'DB_LINKED' || code === 'RESULT_LINKED' || text.includes('HIGHLIGHT LINKED') || text.includes('LINKED')) {
      outcomeReason = detail;
      const vidMatch = text.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/);
      if (vidMatch) {
        outcomeId = vidMatch[1];
        outcomeUrl = `https://youtu.be/${outcomeId}`;
      }
    } else if (code === 'COOLDOWN_PROTECTED' || code === 'COOLDOWN' || text.includes('COOLDOWN')) {
      outcomeReason = detail;
    } else if (
      code === 'RESULT_EMPTY' ||
      code === 'RESULT_UNLINKED' ||
      text.includes('No eligible highlight candidates found') ||
      text.includes('preliminary candidate(s) rejected') ||
      text.includes('0 matching highlight videos found')
    ) {
      outcomeReason = detail || 'No eligible highlight candidates found';
    } else if (code === 'CHANNEL_EMPTY' || text.includes('0 matching videos') || text.includes('0 public uploads')) {
      if (!outcomeReason) outcomeReason = detail || 'Official channels scanned with no highlight videos found';
    } else if (code === 'NOT_FOUND' || text.includes('NO HIGHLIGHT FOUND')) {
      outcomeReason = detail || 'No verified highlight video found';
    }
  }

  const matchedVideoLines = step2Candidates.filter((c) => c.includes('https://youtu.be/'));
  const hasMatchedCandidates = matchedVideoLines.length > 0 || step3Verdicts.length > 0;
  const isCd = outcomeReason.toLowerCase().includes('cooldown');
  const status: MatchCycleRun['status'] = outcomeId ? 'LINKED' : isCd ? 'COOLDOWN' : outcomeReason ? 'UNLINKED' : 'SEARCHED';
  const stoppedAtStep = status === 'UNLINKED' || status === 'SEARCHED' ? (hasMatchedCandidates ? 3 : 2) : undefined;

  let stoppedReason: string | undefined;
  if (stoppedAtStep) {
    if (
      stoppedAtStep === 3 &&
      step3Verdicts.length > 0 &&
      (!outcomeReason || outcomeReason.startsWith('No eligible highlight candidates found'))
    ) {
      const rejSummary = step3Verdicts
        .filter((v) => !v.isAccepted)
        .slice(0, 2)
        .map((v) => `${v.candidateId} (${v.channel}): ${v.verdictReason}`)
        .join('; ');
      stoppedReason = rejSummary
        ? `${step3Verdicts.length} candidate(s) rejected in Step 3 — ${rejSummary}`
        : outcomeReason;
    } else {
      stoppedReason =
        outcomeReason ||
        (stoppedAtStep === 2
          ? '0 matching videos found for teams across scanned official channels'
          : 'No verified official highlights accepted');
    }
  }

  return {
    cycleId,
    timestamp: timestamp || 'Recently',
    query,
    step1Channels,
    step2Candidates,
    step3Verdicts,
    step4Outcome: outcomeReason || (outcomeId ? `Linked video ${outcomeId}` : 'No highlight found yet'),
    outcomeVideoId: outcomeId,
    outcomeVideoUrl: outcomeUrl,
    status,
    stoppedAtStep,
    stoppedReason,
    scannedUploads: Object.keys(scannedUploads).length > 0 ? scannedUploads : undefined,
  };
}
