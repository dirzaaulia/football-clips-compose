'use client';

import React, { useMemo } from 'react';
import { DollarSign, Layers, AlertTriangle, Zap, CheckCircle2, WifiOff, Smartphone } from 'lucide-react';
import { UserAnalyticsEvent } from '../../types';

interface AdMonetizationDeckProps {
  events: UserAnalyticsEvent[];
}

interface PlacementRow {
  placement: string;
  nativeFills: number;
  bannerFallbacks: number;
  noFills: number;
  loadErrors: number;
}

interface ErrorRow {
  key: string;
  errorType: string;
  format: string;
  placement: string;
  count: number;
  lastReason: string;
}

const AD_EVENT_NAMES = new Set([
  'ad_filled_native',
  'ad_fallback_banner',
  'ad_no_fill',
  'ad_load_error',
  'ad_interstitial_shown',
  'ad_app_open_shown',
]);

export function AdMonetizationDeck({ events }: AdMonetizationDeckProps) {
  const metrics = useMemo(() => {
    let nativeFills = 0;
    let bannerFallbacks = 0;
    let noFills = 0;
    let loadErrors = 0;
    let interstitials = 0;
    let appOpens = 0;
    const byPlacement = new Map<string, PlacementRow>();
    const byError = new Map<string, ErrorRow>();

    const ensureRow = (placement: string): PlacementRow => {
      const existing = byPlacement.get(placement);
      if (existing) return existing;
      const created: PlacementRow = { placement, nativeFills: 0, bannerFallbacks: 0, noFills: 0, loadErrors: 0 };
      byPlacement.set(placement, created);
      return created;
    };

    for (const ev of events) {
      if (!AD_EVENT_NAMES.has(ev.event_name)) continue;
      const placement = String(ev.payload?.placement || 'general');
      if (ev.event_name === 'ad_filled_native') {
        nativeFills++;
        ensureRow(placement).nativeFills++;
      } else if (ev.event_name === 'ad_fallback_banner') {
        bannerFallbacks++;
        ensureRow(placement).bannerFallbacks++;
      } else if (ev.event_name === 'ad_no_fill' || ev.event_name === 'ad_load_error') {
        const format = String(ev.payload?.format || 'native');
        const reason = String(ev.payload?.reason || 'Unknown');
        if (reason.toUpperCase().includes('CANCELLED')) continue;
        const rawType = String(ev.payload?.error_type || '').toUpperCase();
        const inferredNetwork = reason.includes('NETWORK') || reason.includes('Code 2');
        const errorType = rawType || (inferredNetwork ? 'NETWORK_ERROR' : 'NO_FILL');
        if (errorType === 'NO_FILL') {
          noFills++;
          ensureRow(placement).noFills++;
        } else {
          loadErrors++;
          ensureRow(placement).loadErrors++;
        }
        const errKey = `${errorType}|${format}|${placement}`;
        const existingErr = byError.get(errKey);
        if (existingErr) {
          existingErr.count++;
        } else {
          byError.set(errKey, { key: errKey, errorType, format, placement, count: 1, lastReason: reason });
        }
      } else if (ev.event_name === 'ad_interstitial_shown') {
        interstitials++;
      } else if (ev.event_name === 'ad_app_open_shown') {
        appOpens++;
      }
    }

    const totalFilled = nativeFills + bannerFallbacks;
    const totalAttempts = totalFilled + noFills;
    const fillRatePct = totalAttempts > 0 ? Math.round((totalFilled / totalAttempts) * 100) : 0;
    const rows = Array.from(byPlacement.values()).sort(
      (a, b) => (b.nativeFills + b.bannerFallbacks + b.noFills + b.loadErrors) - (a.nativeFills + a.bannerFallbacks + a.noFills + a.loadErrors),
    );
    const errorRows = Array.from(byError.values()).sort((a, b) => b.count - a.count);

    return { nativeFills, bannerFallbacks, noFills, loadErrors, interstitials, appOpens, fillRatePct, totalAttempts, rows, errorRows };
  }, [events]);

  return (
    <div className="bg-[#121316] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between border-b border-white/10 pb-3">
        <div className="flex items-center gap-2">
          <DollarSign className="w-4 h-4 text-[#DFFF00]" />
          <h4 className="text-xs font-bold font-mono text-white uppercase tracking-wider">
            AdMob Waterfall & Fill Telemetry (Prod Only)
          </h4>
        </div>
        <span className="text-xs font-mono px-2.5 py-0.5 rounded-md bg-[#DFFF00]/15 text-[#DFFF00] border border-[#DFFF00]/30 font-bold">
          Fill Rate: {metrics.totalAttempts > 0 ? `${metrics.fillRatePct}%` : 'Awaiting Prod Data'}
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
        <KpiCard label="Native Fills" value={metrics.nativeFills} icon={<CheckCircle2 className="w-3.5 h-3.5 text-[#DFFF00]" />} accentClass="text-[#DFFF00]" />
        <KpiCard label="Banner Fallbacks" value={metrics.bannerFallbacks} icon={<Layers className="w-3.5 h-3.5 text-[#38BDF8]" />} accentClass="text-[#38BDF8]" />
        <KpiCard label="True NO_FILL" value={metrics.noFills} icon={<AlertTriangle className="w-3.5 h-3.5 text-[#FF2E4D]" />} accentClass="text-[#FF2E4D]" />
        <KpiCard label="Network/SDK Err" value={metrics.loadErrors} icon={<WifiOff className="w-3.5 h-3.5 text-[#F59E0B]" />} accentClass="text-[#F59E0B]" />
        <KpiCard label="Interstitials" value={metrics.interstitials} icon={<Zap className="w-3.5 h-3.5 text-[#F59E0B]" />} accentClass="text-[#F59E0B]" />
        <KpiCard label="App Open" value={metrics.appOpens} icon={<Smartphone className="w-3.5 h-3.5 text-[#DFFF00]" />} accentClass="text-[#DFFF00]" />
      </div>

      {metrics.rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-white/10 text-white/60 text-xs uppercase">
                <th className="py-2 pr-3">Placement</th>
                <th className="py-2 px-2 text-right">Native</th>
                <th className="py-2 px-2 text-right">Banner</th>
                <th className="py-2 px-2 text-right">NO_FILL</th>
                <th className="py-2 pl-2 text-right">Net/SDK Err</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {metrics.rows.map((row) => (
                <tr key={row.placement} className="text-white">
                  <td className="py-2 pr-3 font-bold uppercase text-white/80">{row.placement}</td>
                  <td className="py-2 px-2 text-right text-[#DFFF00]">{row.nativeFills}</td>
                  <td className="py-2 px-2 text-right text-[#38BDF8]">{row.bannerFallbacks}</td>
                  <td className="py-2 px-2 text-right text-[#FF2E4D]">{row.noFills}</td>
                  <td className="py-2 pl-2 text-right text-[#F59E0B]">{row.loadErrors}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {metrics.errorRows.length > 0 && (
        <div className="pt-2 border-t border-white/10 space-y-2">
          <p className="text-xs font-mono text-white/60 uppercase tracking-wider">Ad Error Breakdown</p>
          <div className="space-y-1.5">
            {metrics.errorRows.slice(0, 6).map((err) => (
              <div key={err.key} className="flex items-center justify-between gap-2 text-xs font-mono bg-[#0A0A0C]/60 border border-white/10 rounded-lg px-3 py-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`px-1.5 py-0.5 rounded text-xs font-bold ${err.errorType === 'NO_FILL' ? 'bg-[#FF2E4D]/15 text-[#FF2E4D]' : 'bg-[#F59E0B]/15 text-[#F59E0B]'}`}>
                    {err.errorType}
                  </span>
                  <span className="text-white/80 uppercase">{err.format}/{err.placement}</span>
                  <span className="text-white/45 truncate">{err.lastReason}</span>
                </div>
                <span className="text-white font-bold shrink-0">{err.count}x</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function KpiCard({ label, value, icon, accentClass }: { label: string; value: number; icon: React.ReactNode; accentClass: string }) {
  return (
    <div className="bg-[#0A0A0C]/70 border border-white/10 rounded-xl p-3">
      <p className="text-xs font-mono text-white/60 uppercase tracking-wider">{label}</p>
      <div className="flex items-center gap-1.5 mt-1">
        {icon}
        <p className={`text-base font-bold font-mono ${accentClass}`}>{value}</p>
      </div>
    </div>
  );
}
