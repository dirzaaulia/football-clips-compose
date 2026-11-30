'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Bug, DollarSign, Megaphone, AlertOctagon, CheckCircle2 } from 'lucide-react';
import { database } from '@/lib/database';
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

export function CrashesAndRevenuePanel({ events }: CrashesAndRevenuePanelProps) {
  const [crashes, setCrashes] = useState<CrashRow[]>([]);
  const [loadingCrashes, setLoadingCrashes] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const { data } = await database
          .from('app_crashes')
          .select('id, device_id, platform, app_version, error_type, error_message, created_at')
          .order('created_at', { ascending: false })
          .limit(15);
        if (active && data) setCrashes(data as CrashRow[]);
      } finally {
        if (active) setLoadingCrashes(false);
      }
    };
    load();
    return () => { active = false; };
  }, []);

  const summary = useMemo(() => {
    let adFills = 0;
    let adFails = 0;
    let paywallViews = 0;
    let purchases = 0;
    let purchaseFails = 0;

    for (const ev of events) {
      if (ev.event_name === 'ad_filled_native' || ev.event_name === 'ad_impression') adFills++;
      else if (ev.event_name === 'ad_load_failed') adFails++;
      else if (ev.event_name === 'paywall_view') paywallViews++;
      else if (
        ev.event_name === 'purchase_completed' ||
        ev.event_name === 'rc_initial_purchase' ||
        ev.event_name === 'rc_renewal'
      ) {
        purchases++;
      } else if (ev.event_name === 'purchase_failed' || ev.event_name === 'rc_billing_issue') {
        purchaseFails++;
      }
    }

    return { adFills, adFails, paywallViews, purchases, purchaseFails };
  }, [events]);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div>
          <h4 className="text-xs font-bold font-mono text-slate-100 uppercase tracking-wider">
            Unified Monetization & Crashlytics Mirror
          </h4>
          <p className="text-[11px] text-slate-400 font-mono">
            Combined RevenueCat, AdMob & Crashlytics / Client Error stream
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-3 space-y-1">
          <p className="text-[10px] font-mono text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <Megaphone className="w-3.5 h-3.5 text-cyan-400" /> AdMob Telemetry
          </p>
          <p className="text-base font-bold font-mono text-cyan-300">{summary.adFills.toLocaleString()} Fills / Impressions</p>
          <p className="text-[10px] font-mono text-slate-500">{summary.adFails} load failures logged</p>
        </div>

        <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-3 space-y-1">
          <p className="text-[10px] font-mono text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <DollarSign className="w-3.5 h-3.5 text-emerald-400" /> RevenueCat Funnel
          </p>
          <p className="text-base font-bold font-mono text-emerald-300">{summary.purchases} Verified Purchases</p>
          <p className="text-[10px] font-mono text-slate-500">
            {summary.paywallViews} paywall views · {summary.purchaseFails} billing errors
          </p>
        </div>

        <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-3 space-y-1">
          <p className="text-[10px] font-mono text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <Bug className="w-3.5 h-3.5 text-rose-400" /> App & Web Crashes
          </p>
          <p className="text-base font-bold font-mono text-rose-300">{crashes.length} Recent Reports</p>
          <p className="text-[10px] font-mono text-slate-500">Android Crashlytics + Web Error Boundary</p>
        </div>
      </div>

      {loadingCrashes ? (
        <div className="h-16 rounded-xl bg-slate-950/60 border border-slate-800 animate-pulse" />
      ) : crashes.length === 0 ? (
        <div className="p-3 rounded-xl bg-emerald-950/20 border border-emerald-800/40 flex items-center gap-2 text-xs font-mono text-emerald-300">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Zero fatal crashes or unhandled client errors recorded.</span>
        </div>
      ) : (
        <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
          {crashes.map((c) => (
            <div key={c.id} className="p-2.5 rounded-lg bg-slate-950/70 border border-rose-900/30 flex items-start justify-between gap-2 text-[11px] font-mono">
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <AlertOctagon className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  <span className="font-bold text-rose-300">{c.error_type}</span>
                  <span className="px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 text-[10px]">{c.platform}</span>
                  {c.app_version && <span className="text-slate-500">v{c.app_version}</span>}
                </div>
                <p className="text-slate-300 truncate">{c.error_message}</p>
              </div>
              <span className="text-[10px] text-slate-500 shrink-0">{formatWibDateTime(c.created_at)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
