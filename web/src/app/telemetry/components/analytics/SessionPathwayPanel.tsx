'use client';

import React from 'react';
import { MapPin, Cpu } from 'lucide-react';
import { EnrichedSession, formatDuration, formatWibDateTime } from './analyticsHelper';
import { formatEventNarrative } from './SessionEventFormatter';

export function SessionPathwayPanel({ activeSession }: { activeSession: EnrichedSession | null }) {
  return (
    <div className="md:col-span-7 bg-[#0A0A0C]/60 rounded-xl p-4 border border-white/10 space-y-4 max-h-[540px] overflow-y-auto">
      {activeSession && (
        <div className="space-y-4">
          <div className="p-3 rounded-lg bg-[#121316]/90 border border-white/10 space-y-2 text-xs font-mono">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-white font-bold text-xs">
                {activeSession.deviceName || 'Device'} ({activeSession.events.length} Actions · {formatDuration(activeSession.durationSec)})
              </span>
              <span className="text-cyan-400">{formatWibDateTime(activeSession.startTime)}</span>
            </div>
            <div className="flex items-center gap-3 flex-wrap text-white/60">
              <span className="inline-flex items-center gap-1">
                <Cpu className="w-3 h-3 text-white/45" /> {activeSession.deviceId}
              </span>
              {activeSession.appVersion && <span>v{activeSession.appVersion}</span>}
              {activeSession.country && (
                <span className="inline-flex items-center gap-1 text-emerald-300">
                  <MapPin className="w-3 h-3" /> {activeSession.country}
                  {activeSession.city ? `, ${activeSession.city}` : ''}
                </span>
              )}
            </div>
          </div>

          <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-[#1A1C22]">
            {activeSession.events.map((ev, idx) => {
              const { title, subtitle, Icon, color } = formatEventNarrative(ev);
              return (
                <div key={`${ev.id}-${idx}`} className="relative">
                  <div className={`absolute -left-6 top-1 p-1 rounded-full border ${color}`}>
                    <Icon className="w-2.5 h-2.5" />
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-white">{title}</p>
                      <span className="text-xs font-mono text-white/45 shrink-0">
                        {formatWibDateTime(ev.created_at)}
                      </span>
                    </div>
                    {subtitle && <p className="text-xs font-mono text-white/60">{subtitle}</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
