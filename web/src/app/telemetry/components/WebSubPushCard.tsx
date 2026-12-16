'use client';

import React, { useState } from 'react';
import { CheckCircle, ChevronDown, ChevronUp, ExternalLink, XCircle, Zap } from 'lucide-react';
import { TONE_CLASS, Tone, toneForLevel } from '../theme';

export interface UnifiedWebSubPush {
  videoId: string;
  title: string;
  channel: string;
  verdict: 'LINKED' | 'REJECTED' | 'PUSH';
  reason?: string;
  timestamp: string;
  steps: { name: string; level: string; text: string; time?: string }[];
}

const VERDICT_TONE: Record<UnifiedWebSubPush['verdict'], Tone> = { LINKED: 'ok', REJECTED: 'error', PUSH: 'info' };
const VERDICT_ICON = { LINKED: CheckCircle, REJECTED: XCircle, PUSH: Zap } as const;

function formatWib(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.toLocaleString('en-GB', { timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })} WIB`;
}

function StepTrace({ steps }: { steps: UnifiedWebSubPush['steps'] }) {
  return (
    <div className="bg-[#0A0A0C] border-t border-white/10 p-3 space-y-1.5 text-xs">
      {steps.map((st, i) => (
        <div key={i} className="flex items-start gap-2 py-1 border-b border-white/5 last:border-0">
          <span className={`px-1.5 rounded shrink-0 font-bold ${TONE_CLASS[toneForLevel(st.level)].badge}`}>{st.name}</span>
          <span className="text-white/80 flex-1">{st.text}</span>
          {st.time && <span className="text-white/50 shrink-0">{st.time}</span>}
        </div>
      ))}
    </div>
  );
}

export function WebSubPushCard({ push }: { push: UnifiedWebSubPush }) {
  const [open, setOpen] = useState(false);
  const tone = TONE_CLASS[VERDICT_TONE[push.verdict]];
  const Icon = VERDICT_ICON[push.verdict];
  return (
    <div className="bg-[#121316] border border-white/10 rounded-xl overflow-hidden">
      <div className="p-4 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${tone.badge}`}>
            <Icon className="w-3.5 h-3.5" />
            {push.verdict}
          </span>
          <span className="text-xs text-white/60">{formatWib(push.timestamp)}</span>
        </div>
        <h4 className="text-sm font-bold text-white leading-snug">{push.title}</h4>
        {push.channel && <p className="text-xs text-white/70">{push.channel}</p>}
        {push.reason && <p className={`text-xs ${tone.text}`}>{push.reason}</p>}
        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="inline-flex items-center gap-1 min-h-10 text-xs text-white/60 hover:text-white cursor-pointer"
          >
            <span>{push.steps.length} steps</span>
            {open ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
          <a
            href={`https://youtu.be/${push.videoId}`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open on YouTube"
            className="inline-flex items-center gap-1 min-h-10 text-xs text-[#38BDF8] hover:underline"
          >
            <span>YouTube</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
      {open && push.steps.length > 0 && <StepTrace steps={push.steps} />}
    </div>
  );
}
