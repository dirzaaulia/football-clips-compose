import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { TONE_CLASS, Tone } from '../../theme';

interface KpiTileProps {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  tone?: Tone;
}

/** Big number on top, quiet label and hint below; one accent per tile. */
export function KpiTile({ label, value, hint, icon: Icon, tone = 'ok' }: KpiTileProps) {
  const t = TONE_CLASS[tone];
  return (
    <div className="relative overflow-hidden rounded-2xl bg-[#0A0A0C] border border-white/10 p-4 min-h-[112px] flex flex-col justify-between">
      <Icon className={`absolute top-3 right-3 w-4 h-4 ${t.text} opacity-80`} aria-hidden="true" />
      <p className="text-xs text-white/60 pr-6">{label}</p>
      <p className={`font-scoreboard text-3xl sm:text-4xl leading-none tracking-wide ${t.text}`}>{value}</p>
      {hint ? <p className="text-xs text-white/50 truncate">{hint}</p> : <span />}
    </div>
  );
}

export function KpiTileSkeleton() {
  return <div className="rounded-2xl bg-[#0A0A0C] border border-white/10 min-h-[112px] animate-pulse" />;
}
