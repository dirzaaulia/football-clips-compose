'use client';

import React from 'react';
import { ExternalLink, ShieldCheck, Globe, Radio, Tv } from 'lucide-react';

export interface BroadcasterRight {
  competition_id: string;
  country_code: string;
  country_name: string;
  broadcaster_name: string;
  stream_url: string;
  official_youtube_channel?: string | null;
  is_global_fallback?: boolean;
  is_direct_live_stream?: boolean;
  tier?: string;
}

export type TierKind = 'local' | 'regional' | 'official_d2c' | 'global';

export function resolveTierKind(tier?: string): TierKind {
  if (tier === 'TERRITORIAL_EXCLUSIVE') return 'local';
  if (tier === 'GLOBAL_D2C_OFFICIAL') return 'official_d2c';
  if (tier?.startsWith('REGIONAL_')) return 'regional';
  return 'global';
}

function TierBadge({ kind }: { kind: TierKind }) {
  if (kind === 'local') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 font-tech text-[10px] font-bold text-emerald-400">
        <ShieldCheck className="w-3 h-3" /> Verified Local
      </span>
    );
  }
  if (kind === 'regional') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 font-tech text-[10px] font-bold text-sky-300">
        <Radio className="w-3 h-3" /> Regional Partner
      </span>
    );
  }
  if (kind === 'official_d2c') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#DFFF00]/15 border border-[#DFFF00]/30 font-tech text-[10px] font-bold text-[#DFFF00]">
        <Tv className="w-3 h-3" /> Official Global D2C
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/5 border border-white/15 font-tech text-[10px] font-bold text-white/60">
      <Globe className="w-3 h-3" /> Global Portal
    </span>
  );
}

function BroadcastCardFooter({
  right,
  ytHandle,
  ytHref,
}: {
  right: BroadcasterRight;
  ytHandle?: string;
  ytHref: string | null;
}) {
  return (
    <div className="flex items-center justify-between pt-2 border-t border-white/5 gap-2">
      {ytHref ? (
        <a href={ytHref} target="_blank" rel="noopener noreferrer" aria-label={`Open ${ytHandle} on YouTube`} className="font-mono text-[11px] text-[#38BDF8] hover:underline truncate">
          {ytHandle}
        </a>
      ) : (
        <span className="font-mono text-[10px] text-white/40">{right.country_code}</span>
      )}
      <a
        href={right.stream_url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-[#DFFF00] text-white hover:text-[#0A0A0C] font-tech text-[11px] font-bold transition-colors shrink-0"
      >
        <span>{right.is_direct_live_stream ? 'Watch' : 'Guide'}</span>
        <ExternalLink className="w-3 h-3" />
      </a>
    </div>
  );
}

export default function BroadcastCard({ compId, compName, right }: { compId: string; compName: string; right: BroadcasterRight }) {
  const kind = resolveTierKind(right.tier);
  const ytHandle = right.official_youtube_channel?.trim();
  const ytHref = ytHandle ? `https://www.youtube.com/${ytHandle.startsWith('@') ? ytHandle : `@${ytHandle}`}` : null;

  return (
    <div data-testid="broadcast-card" className="p-3.5 rounded-xl bg-[#18191E] border border-white/10 hover:border-white/25 transition-all flex flex-col justify-between gap-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-tech text-[10px] text-white/50 uppercase tracking-wider">{compId}</div>
          <div className="font-scoreboard text-sm text-white truncate">{compName}</div>
        </div>
        <TierBadge kind={kind} />
      </div>
      <div className="font-tech text-sm font-bold text-white leading-snug">{right.broadcaster_name}</div>
      <BroadcastCardFooter right={right} ytHandle={ytHandle} ytHref={ytHref} />
    </div>
  );
}
