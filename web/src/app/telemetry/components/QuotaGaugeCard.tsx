'use client';

import React from 'react';
import { Activity, ShieldCheck, Zap } from 'lucide-react';
import { QuotaStatus } from '../types';

interface QuotaGaugeCardProps {
  quota?: QuotaStatus;
}

function formatResetWib(hoursLeft: number): string {
  return new Date(Date.now() + hoursLeft * 3_600_000).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' });
}

export function QuotaGaugeCard({ quota }: QuotaGaugeCardProps) {
  const limit = quota?.limit || 60000;
  const hits = quota?.hits_today || 0;
  const remaining = quota?.remaining ?? (limit - hits);
  const resetWib = formatResetWib(quota?.hours_until_reset ?? 0);
  const usedPercent = Math.min(100, Math.max(0, (hits / limit) * 100));

  return (
    <div className="bg-[#121316]/90 border border-white/10 rounded-xl p-5 shadow-lg backdrop-blur-sm">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Activity className="w-5 h-5 text-[#DFFF00]" />
          <h3 className="text-sm font-semibold tracking-wide text-white uppercase">
            YouTube API Quota
          </h3>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#DFFF00]/10 text-[#DFFF00] border border-[#DFFF00]/20">
          <ShieldCheck className="w-3.5 h-3.5" />
          60,000 / day
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
        <div className="bg-[#0A0A0C]/60 p-3 rounded-lg border border-white/10">
          <p className="text-xs font-medium text-white/60 uppercase">Today&apos;s Usage</p>
          <p className="text-lg font-bold font-mono text-[#DFFF00]">{hits.toLocaleString()} <span className="text-xs text-white/45">units</span></p>
        </div>
        <div className="bg-[#0A0A0C]/60 p-3 rounded-lg border border-white/10">
          <p className="text-xs font-medium text-white/60 uppercase">Remaining</p>
          <p className="text-lg font-bold font-mono text-[#DFFF00]">{remaining.toLocaleString()} <span className="text-xs text-white/45">units</span></p>
        </div>
        <div className="bg-[#0A0A0C]/60 p-3 rounded-lg border border-white/10">
          <p className="text-xs font-medium text-white/60 uppercase">Daily Capacity</p>
          <p className="text-lg font-bold font-mono text-white">{limit.toLocaleString()} <span className="text-xs text-white/45">units</span></p>
        </div>
        <div className="bg-[#0A0A0C]/60 p-3 rounded-lg border border-white/10">
          <p className="text-xs font-medium text-white/60 uppercase">Reset</p>
          <p className="text-lg font-bold font-mono text-[#F59E0B]">{resetWib} <span className="text-xs text-white/45">WIB</span></p>
        </div>
      </div>

      <div>
        <div className="flex justify-between text-xs text-white/60 font-mono mb-1.5">
          <span>Capacity Consumed: {usedPercent.toFixed(1)}%</span>
          <span>Headroom: {(100 - usedPercent).toFixed(1)}%</span>
        </div>
        <div className="w-full bg-white/5 h-2.5 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#DFFF00] via-[#38BDF8] to-[#DFFF00] rounded-full transition-all duration-500"
            style={{ width: `${Math.max(usedPercent, 2)}%` }}
          />
        </div>
        <p className="text-xs text-white/45 mt-2 flex items-center gap-1.5">
          <Zap className="w-3.5 h-3.5 text-[#DFFF00]" />
          Counted by the daemon and audit tools. Google Cloud Console is the source of truth.
        </p>
      </div>
    </div>
  );
}
