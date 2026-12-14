'use client';

import React from 'react';
import { FcmDeliveryDay } from '../fcmLiveData';

interface FcmDeliveryHealthProps {
  days: FcmDeliveryDay[];
  rawTotal?: number;
  rawOk?: number;
  rawFailed?: number;
}

function pct(v: number | null | undefined): string {
  return v === null || v === undefined ? '-' : `${Number(v).toFixed(1)}%`;
}

function ServerDispatchCard({ rawTotal, rawOk, rawFailed }: { rawTotal: number; rawOk: number; rawFailed: number }) {
  const rate = rawTotal > 0 ? ((rawOk / rawTotal) * 100).toFixed(1) : '-';
  return (
    <div className="bg-[#121316] border border-white/10 rounded-2xl p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-tech font-bold text-white/80 uppercase tracking-wider">Server Dispatch Health</p>
        <span className="text-xs font-tech text-white/50">Live Push Log</span>
      </div>
      <div className="grid grid-cols-3 gap-2.5 text-center">
        <Stat label="Sent OK" value={String(rawOk)} tone="text-emerald-400" />
        <Stat label="Failed" value={String(rawFailed)} tone={rawFailed > 0 ? 'text-rose-400' : 'text-white/70'} />
        <Stat label="Success" value={rawTotal > 0 ? `${rate}%` : '-'} tone="text-[#DFFF00]" />
      </div>
    </div>
  );
}

export function FcmDeliveryHealth({ days, rawTotal = 0, rawOk = 0, rawFailed = 0 }: FcmDeliveryHealthProps) {
  const activeDay = days.find((d) => d.accepted > 0);
  const latestDay = days[0];
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <ServerDispatchCard rawTotal={rawTotal} rawOk={rawOk} rawFailed={rawFailed} />
      <div className="bg-[#121316] border border-white/10 rounded-2xl p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-tech font-bold text-white/80 uppercase tracking-wider">Android Daily Delivery</p>
          <span className="text-xs font-tech text-white/50">
            {activeDay ? `Day: ${activeDay.day}` : latestDay ? `Latest: ${latestDay.day}` : 'No report yet'}
          </span>
        </div>
        {activeDay ? (
          <div className="grid grid-cols-4 gap-2 text-center">
            <Stat label="Accepted" value={String(activeDay.accepted)} tone="text-white" />
            <Stat label="Delivered" value={pct(activeDay.delivered_pct)} tone="text-emerald-400" />
            <Stat label="Delayed" value={pct(activeDay.delayed_pct)} tone="text-amber-400" />
            <Stat label="Dropped" value={pct(activeDay.dropped_pct)} tone="text-rose-400" />
          </div>
        ) : (
          <p className="text-xs font-tech text-white/55 leading-relaxed pt-1">
            Daily device delivery percentages appear once Google aggregates enough opted-in Android volume above its privacy threshold.
          </p>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="bg-[#0A0A0C] border border-white/10 rounded-xl p-2.5">
      <p className="text-xs font-tech text-white/50 uppercase">{label}</p>
      <p className={`text-base sm:text-lg font-bold font-tech ${tone}`}>{value}</p>
    </div>
  );
}
