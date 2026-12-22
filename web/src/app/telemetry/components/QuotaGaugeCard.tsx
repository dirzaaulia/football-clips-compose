'use client';

import React, { useEffect, useState } from 'react';
import { Activity } from 'lucide-react';
import { QuotaStatus } from '../types';
import { TONE_CLASS } from '../theme';
import { formatCountdown, formatWibClock, minutesSince, resetInstant } from './quotaFormat';

interface QuotaGaugeCardProps {
  quota?: QuotaStatus;
}

function Stat({ label, value, unit, accent }: { label: string; value: string; unit: string; accent: string }) {
  return (
    <div className="bg-[#0A0A0C] p-3 rounded-xl border border-white/10">
      <p className="text-xs text-white/60">{label}</p>
      <p className={`font-scoreboard text-2xl leading-tight ${accent}`}>
        {value} <span className="font-sans text-xs text-white/50">{unit}</span>
      </p>
    </div>
  );
}

function SourceBadge({ quota, now }: { quota: QuotaStatus; now: number }) {
  const google = quota.source === 'cloud_monitoring';
  const age = minutesSince(quota.synced_at, now);
  const stale = google && (age === null || age > 30);
  const tone = stale || !google ? TONE_CLASS.warn : TONE_CLASS.ok;
  const label = google ? 'Google Cloud' : 'Daemon counter';
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${tone.badge}`}>
      {label}
      {age !== null && <span className="font-normal opacity-80">{age < 1 ? 'just now' : `${age} min ago`}</span>}
    </span>
  );
}

export function QuotaGaugeCard({ quota }: QuotaGaugeCardProps) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  const limit = quota?.limit || 60000;
  const used = quota?.hits_today ?? 0;
  const remaining = quota?.remaining ?? Math.max(limit - used, 0);
  const reset = resetInstant(quota, now);
  const pct = Math.min(100, Math.max(0, (used / limit) * 100));
  const barTone = pct >= 90 ? 'bg-[#FF2E4D]' : pct >= 75 ? 'bg-[#F59E0B]' : 'bg-[#DFFF00]';

  return (
    <div className="bg-[#121316] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="w-5 h-5 text-[#DFFF00]" />
          <h3 className="text-sm font-semibold text-white">YouTube API quota</h3>
        </div>
        {quota && <SourceBadge quota={quota} now={now} />}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Stat label="Used today" value={used.toLocaleString()} unit="units" accent="text-[#DFFF00]" />
        <Stat label="Remaining" value={remaining.toLocaleString()} unit="units" accent={remaining === 0 ? 'text-[#FF2E4D]' : 'text-white'} />
        <Stat
          label={quota?.search_limit ? `Searches (of ${quota.search_limit.toLocaleString()})` : 'Searches today'}
          value={(quota?.search_hits ?? 0).toLocaleString()}
          unit="calls"
          accent="text-[#38BDF8]"
        />
        <Stat
          label={reset ? `Resets in ${formatCountdown(reset - now)}` : 'Resets'}
          value={reset ? formatWibClock(reset) : '-'}
          unit="WIB"
          accent="text-[#F59E0B]"
        />
      </div>
      <div className="space-y-1.5">
        {!quota && (
          <p className="text-xs font-semibold text-[#F59E0B]">Quota telemetry unavailable — awaiting daemon sync.</p>
        )}
        <div className="flex justify-between text-xs text-white/60">
          <span>{pct.toFixed(1)}% of {limit.toLocaleString()} units used</span>
          <span>{(100 - pct).toFixed(1)}% left</span>
        </div>
        <div className="w-full bg-white/5 h-2 rounded-full overflow-hidden">
          <div className={`h-full rounded-full transition-all duration-500 ${barTone}`} style={{ width: `${Math.max(pct, 1)}%` }} />
        </div>
        {quota?.search_limit ? (
          <SearchQuotaBar used={quota.search_hits ?? 0} limit={quota.search_limit} />
        ) : null}
      </div>
    </div>
  );
}

function SearchQuotaBar({ used, limit }: { used: number; limit: number }) {
  const sPct = Math.min(100, Math.max(0, (used / limit) * 100));
  const tone = sPct >= 90 ? 'bg-[#FF2E4D]' : sPct >= 75 ? 'bg-[#F59E0B]' : 'bg-[#38BDF8]';
  return (
    <div className="pt-1 space-y-1">
      <div className="flex justify-between text-xs text-white/60">
        <span>search.list: {used.toLocaleString()} / {limit.toLocaleString()}</span>
        <span>{sPct.toFixed(1)}%</span>
      </div>
      <div className="w-full bg-white/5 h-1.5 rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-500 ${tone}`} style={{ width: `${Math.max(sPct, 1)}%` }} />
      </div>
    </div>
  );
}
