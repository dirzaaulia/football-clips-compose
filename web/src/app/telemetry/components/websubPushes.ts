import { TelemetryEvent } from '../types';
import { UnifiedWebSubPush } from './WebSubPushCard';

type PushStep = UnifiedWebSubPush['steps'][number];

const VIDEO_RX = /youtu\.be\/([a-zA-Z0-9_-]{11})|\(([a-zA-Z0-9_-]{11})\)/;
const CHANNEL_RX = /\[(UC[A-Za-z0-9_-]{20,})\]/;

function isWebSubEvent(ev: TelemetryEvent): boolean {
  const txt = (ev.event_text || '').toLowerCase();
  if (txt.includes('renewal') || txt.includes('hub.challenge') || txt.includes('handshake')) return false;
  const p = (ev.pipeline || '').toLowerCase();
  const s = (ev.subsystem || '').toLowerCase();
  return p.includes('websub') || s.includes('websub') || txt.includes('websub');
}

/** Channel display name: event attribute, then channel id looked up in the taxonomy; empty when unknown. */
function resolveChannelName(ev: TelemetryEvent, channelIdToName: Record<string, string>): string {
  const attrs = ev.attributes || {};
  const named = (attrs.channel_name as string) || (attrs.channel as string);
  if (named) return named;
  const id = (attrs.channel_id as string) || (ev.event_text || '').match(CHANNEL_RX)?.[1] || '';
  return (id && channelIdToName[id]) || '';
}

function verdictOf(txt: string, attrs: Record<string, unknown>): UnifiedWebSubPush['verdict'] {
  if (txt.includes('LINKED') || attrs.verdict === 'LINKED') return 'LINKED';
  const rejected = txt.includes('REJECT') || txt.includes('UNMATCHED') || txt.includes('GEO BLOCKED') || attrs.verdict === 'REJECTED';
  return rejected ? 'REJECTED' : 'PUSH';
}

function stepOf(ev: TelemetryEvent, verdict: UnifiedWebSubPush['verdict']): PushStep {
  const attrs = ev.attributes || {};
  const fallback = verdict === 'LINKED' ? 'RESULT' : verdict === 'REJECTED' ? 'REJECT' : 'PUSH';
  return {
    name: String(attrs.step || fallback),
    level: ev.level || 'INFO',
    text: ev.event_text || '',
    time: ev.created_at ? new Date(ev.created_at).toLocaleTimeString() : undefined,
  };
}

function mergeVerdict(current: UnifiedWebSubPush['verdict'], next: UnifiedWebSubPush['verdict']): UnifiedWebSubPush['verdict'] {
  if (next === 'LINKED' || current === 'LINKED') return 'LINKED';
  return next === 'REJECTED' ? 'REJECTED' : current;
}

export function buildWebSubPushes(events: TelemetryEvent[], channelIdToName: Record<string, string>): UnifiedWebSubPush[] {
  const pushMap = new Map<string, UnifiedWebSubPush>();
  for (const ev of events.filter(isWebSubEvent)) {
    const txt = ev.event_text || '';
    const attrs = ev.attributes || {};
    const vid = txt.match(VIDEO_RX);
    const videoId = (attrs.video_id as string) || (vid ? vid[1] || vid[2] : '');
    if (!videoId) continue;
    const verdict = verdictOf(txt, attrs);
    const step = stepOf(ev, verdict);
    const reason = (attrs.reason as string) || (txt.includes('rejected:') ? txt.split('rejected:')[1].trim() : undefined);
    const existing = pushMap.get(videoId);
    if (existing) {
      existing.verdict = mergeVerdict(existing.verdict, verdict);
      existing.reason = reason || existing.reason;
      existing.channel = existing.channel || resolveChannelName(ev, channelIdToName);
      existing.steps.push(step);
      continue;
    }
    pushMap.set(videoId, {
      videoId,
      title: (attrs.title as string) || txt.match(/'([^']+)'/)?.[1] || videoId,
      channel: resolveChannelName(ev, channelIdToName),
      verdict,
      reason,
      timestamp: ev.created_at || new Date().toISOString(),
      steps: [step],
    });
  }
  return Array.from(pushMap.values()).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}
