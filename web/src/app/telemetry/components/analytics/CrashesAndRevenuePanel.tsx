'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Bug, DollarSign, Megaphone, AlertOctagon, CheckCircle2, Copy, Check, ChevronDown } from 'lucide-react';
import { adminReadTable } from '@/lib/api-gateway';
import { UserAnalyticsEvent } from '../../types';
import { formatWibDateTime } from './analyticsHelper';

interface CrashRow {
  id: number;
  device_id?: string;
  platform: string;
  app_version?: string;
  error_type: string;
  error_message: string;
  created_at: string;
}

interface CrashesAndRevenuePanelProps {
  events: UserAnalyticsEvent[];
}

function summarizeEvents(events: UserAnalyticsEvent[]) {
  let adFills = 0;
  let adFails = 0;
  let paywallViews = 0;
  let purchases = 0;
  let purchaseFails = 0;
  for (const ev of events) {
    if (ev.event_name === 'ad_filled_native' || ev.event_name === 'ad_impression') adFills++;
    else if (ev.event_name === 'ad_load_failed') adFails++;
    else if (ev.event_name === 'paywall_view') paywallViews++;
    else if (['purchase_completed', 'rc_initial_purchase', 'rc_renewal'].includes(ev.event_name)) purchases++;
    else if (ev.event_name === 'purchase_failed' || ev.event_name === 'rc_billing_issue') purchaseFails++;
  }
  return { adFills, adFails, paywallViews, purchases, purchaseFails };
}

function crashClipboardText(crash: CrashRow): string {
  return [
    `[${crash.platform.toUpperCase()}] ${crash.error_type}${crash.app_version ? ` v${crash.app_version}` : ''}`,
    `Time: ${formatWibDateTime(crash.created_at)}`,
    crash.device_id ? `Device: ${crash.device_id}` : '',
    `Message:\n${crash.error_message}`,
  ].filter(Boolean).join('\n');
}

function CrashReportItem({ crash }: { crash: CrashRow }) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    void navigator.clipboard.writeText(crashClipboardText(crash));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="p-3 rounded-xl bg-[#0A0A0C] border border-rose-500/25 space-y-2 text-xs font-tech">
      <div className="flex items-start justify-between gap-3">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex-1 min-w-0 text-left flex items-start gap-2 cursor-pointer"
        >
          <CrashSummary crash={crash} expanded={expanded} />
          <ChevronDown className={`w-4 h-4 text-white/50 shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </button>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 text-xs shrink-0 cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-[#DFFF00]" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      {expanded && (
        <pre className="p-3 rounded-lg bg-[#121316] border border-white/10 text-xs font-mono text-white/85 whitespace-pre-wrap break-all select-text overflow-x-auto">
          {crash.error_message}
        </pre>
      )}
    </div>
  );
}

export function CrashesAndRevenuePanel({ events }: CrashesAndRevenuePanelProps) {
  const [crashes, setCrashes] = useState<CrashRow[]>([]);
  const [loadingCrashes, setLoadingCrashes] = useState(true);

  useEffect(() => {
    let active = true;
    adminReadTable<CrashRow>('app_crashes', 15)
      .then((data) => { if (active && Array.isArray(data)) setCrashes(data); })
      .catch(() => {})
      .finally(() => { if (active) setLoadingCrashes(false); });
    return () => { active = false; };
  }, []);

  const summary = useMemo(() => summarizeEvents(events), [events]);

  return (
    <div className="bg-[#121316] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="border-b border-white/10 pb-3">
        <h4 className="text-xs font-bold font-tech text-white uppercase tracking-wider">Monetization &amp; Crash Reports</h4>
        <p className="text-xs text-white/55 font-tech">Subscriptions, ad performance, and recent app or web errors</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <MetricTile icon={<Megaphone className="w-3.5 h-3.5 text-[#38BDF8]" />} title="Ad Performance" value={`${summary.adFills.toLocaleString()} Fills`} sub={`${summary.adFails} load failures`} tone="text-[#38BDF8]" />
        <MetricTile icon={<DollarSign className="w-3.5 h-3.5 text-emerald-400" />} title="Subscriptions" value={`${summary.purchases} Verified`} sub={`${summary.paywallViews} views · ${summary.purchaseFails} errors`} tone="text-emerald-300" />
        <MetricTile icon={<Bug className="w-3.5 h-3.5 text-rose-400" />} title="Crash Reports" value={`${crashes.length} Recent`} sub="Click any row to inspect & copy" tone="text-rose-300" />
      </div>
      {loadingCrashes ? (
        <div className="h-16 rounded-xl bg-[#0A0A0C] border border-white/10 animate-pulse" />
      ) : crashes.length === 0 ? (
        <div className="p-3 rounded-xl bg-emerald-950/20 border border-emerald-500/30 flex items-center gap-2 text-xs font-tech text-emerald-300">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Zero fatal crashes or unhandled client errors recorded.</span>
        </div>
      ) : (
        <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
          {crashes.map((c) => <CrashReportItem key={c.id} crash={c} />)}
        </div>
      )}
    </div>
  );
}

function MetricTile({ icon, title, value, sub, tone }: { icon: React.ReactNode; title: string; value: string; sub: string; tone: string }) {
  return (
    <div className="bg-[#0A0A0C] border border-white/10 rounded-xl p-3 space-y-1">
      <p className="text-xs font-tech text-white/60 uppercase tracking-wider flex items-center gap-1.5">{icon} {title}</p>
      <p className={`text-base font-bold font-tech ${tone}`}>{value}</p>
      <p className="text-xs font-tech text-white/50">{sub}</p>
    </div>
  );
}

function CrashSummary({ crash, expanded }: { crash: CrashRow; expanded: boolean }) {
  return (
    <>
      <AlertOctagon className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-rose-300">{crash.error_type}</span>
          <span className="px-2 py-0.5 rounded bg-white/10 text-white/80 text-xs">{crash.platform}</span>
          {crash.app_version && <span className="text-white/50">v{crash.app_version}</span>}
          <span className="text-white/45">{formatWibDateTime(crash.created_at)}</span>
        </div>
        {!expanded && (
          <p className="text-white/75 line-clamp-2 break-words">{crash.error_message}</p>
        )}
      </div>
    </>
  );
}
