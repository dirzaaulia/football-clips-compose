'use client';

import React, { useMemo } from 'react';
import { Crown, Eye, PackageCheck, ShoppingCart, CheckCircle2, XCircle, AlertOctagon, RotateCcw } from 'lucide-react';
import { UserAnalyticsEvent } from '../../types';

interface PremiumFunnelDeckProps {
  events: UserAnalyticsEvent[];
}

export function PremiumFunnelDeck({ events }: PremiumFunnelDeckProps) {
  const stats = useMemo(() => {
    let paywallViews = 0;
    let offeringsLoaded = 0;
    let offeringsFailed = 0;
    let purchaseAttempted = 0;
    let purchaseCompleted = 0;
    let purchaseCancelled = 0;
    let purchaseFailed = 0;
    let restoreAttempted = 0;
    const sources = new Map<string, number>();

    for (const ev of events) {
      switch (ev.event_name) {
        case 'paywall_view': {
          paywallViews++;
          const src = String(ev.payload?.source || 'unknown');
          sources.set(src, (sources.get(src) || 0) + 1);
          break;
        }
        case 'paywall_offerings_loaded':
          offeringsLoaded++;
          break;
        case 'paywall_offerings_failed':
          offeringsFailed++;
          break;
        case 'purchase_attempted':
          purchaseAttempted++;
          break;
        case 'purchase_completed':
          purchaseCompleted++;
          break;
        case 'purchase_cancelled':
          purchaseCancelled++;
          break;
        case 'purchase_failed':
          purchaseFailed++;
          break;
        case 'restore_attempted':
          restoreAttempted++;
          break;
      }
    }

    const conversionPct = paywallViews > 0 ? Math.round((purchaseCompleted / paywallViews) * 100) : 0;
    const sourceList = Array.from(sources.entries()).sort((a, b) => b[1] - a[1]);

    return {
      paywallViews,
      offeringsLoaded,
      offeringsFailed,
      purchaseAttempted,
      purchaseCompleted,
      purchaseCancelled,
      purchaseFailed,
      restoreAttempted,
      conversionPct,
      sourceList,
    };
  }, [events]);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <Crown className="w-4 h-4 text-amber-400" />
          <h4 className="text-xs font-bold font-mono text-slate-100 uppercase tracking-wider">
            RevenueCat Premium Conversion Funnel
          </h4>
        </div>
        <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-md bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold">
          CVR: {stats.paywallViews > 0 ? `${stats.conversionPct}%` : 'Awaiting Prod Data'}
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        <FunnelTile label="Paywall Views" value={stats.paywallViews} icon={<Eye className="w-3.5 h-3.5 text-cyan-400" />} color="text-cyan-400" />
        <FunnelTile label="Offerings OK" value={stats.offeringsLoaded} icon={<PackageCheck className="w-3.5 h-3.5 text-indigo-400" />} color="text-indigo-400" />
        <FunnelTile label="Offerings Err" value={stats.offeringsFailed} icon={<AlertOctagon className="w-3.5 h-3.5 text-orange-400" />} color="text-orange-400" />
        <FunnelTile label="Checkout Tap" value={stats.purchaseAttempted} icon={<ShoppingCart className="w-3.5 h-3.5 text-amber-400" />} color="text-amber-400" />
        <FunnelTile label="Purchased" value={stats.purchaseCompleted} icon={<CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />} color="text-emerald-400" />
        <FunnelTile label="Cancelled" value={stats.purchaseCancelled} icon={<XCircle className="w-3.5 h-3.5 text-slate-400" />} color="text-slate-300" />
        <FunnelTile label="Failed / Restore" value={stats.purchaseFailed + stats.restoreAttempted} icon={<RotateCcw className="w-3.5 h-3.5 text-rose-400" />} color="text-rose-400" />
      </div>

      {stats.sourceList.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-[10px] font-mono text-slate-400 uppercase">Paywall Sources:</span>
          {stats.sourceList.map(([src, count]) => (
            <span key={src} className="px-2.5 py-0.5 bg-slate-950 border border-slate-800 rounded-md text-[11px] font-mono text-slate-300">
              {src}: <span className="text-cyan-400 font-bold">{count}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function FunnelTile({ label, value, icon, color }: { label: string; value: number; icon: React.ReactNode; color: string }) {
  return (
    <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-3">
      <p className="text-[10px] font-mono text-slate-400 uppercase tracking-wider truncate">{label}</p>
      <div className="flex items-center gap-1.5 mt-1">
        {icon}
        <p className={`text-base font-bold font-mono ${color}`}>{value}</p>
      </div>
    </div>
  );
}
