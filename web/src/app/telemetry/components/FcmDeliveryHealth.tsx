'use client';

import React from 'react';
import { FcmDeliveryDay } from '../fcmLiveData';

function pct(v: number | null): string {
  return v === null || v === undefined ? '-' : `${Number(v).toFixed(1)}%`;
}

export function FcmDeliveryHealth({ days }: { days: FcmDeliveryDay[] }) {
  const latest = days[0];
  return (
    <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">Delivery Health (Android, FCM Data API)</p>
        <span className="text-[10px] font-mono text-slate-500">{latest ? `Latest day: ${latest.day}` : 'No data yet'}</span>
      </div>
      {latest ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <Stat label="Accepted" value={String(latest.accepted)} tone="text-white" />
          <Stat label="Delivered" value={pct(latest.delivered_pct)} tone="text-emerald-400" />
          <Stat label="Delayed" value={pct(latest.delayed_pct)} tone="text-amber-400" />
          <Stat label="Dropped" value={pct(latest.dropped_pct)} tone="text-rose-400" />
        </div>
      ) : (
        <p className="text-xs font-mono text-slate-500">
          Google reports aggregates daily and only above a minimum opt-in user threshold.
        </p>
      )}
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
      <p className="text-[10px] font-mono text-slate-500 uppercase">{label}</p>
      <p className={`text-lg font-bold font-mono ${tone}`}>{value}</p>
    </div>
  );
}
