'use client';

import React, { useState, useMemo } from 'react';
import { Smartphone, Globe, Search, ChevronDown } from 'lucide-react';
import { EnrichedSession, formatDuration, formatRelativeAge, formatWibDateTime } from './analyticsHelper';
import { SessionPathwayPanel } from './SessionPathwayPanel';
import { SectionCard } from './SectionCard';

interface SessionJourneyExplorerProps {
  sessions: EnrichedSession[];
  includeHeartbeats: boolean;
  onToggleHeartbeats: () => void;
}

function outcomeBadge(s: EnrichedSession) {
  if (s.hasVideoPlay) return { label: 'Video Played', cls: 'bg-[#DFFF00]/15 text-[#DFFF00] border-[#DFFF00]/30' };
  if (s.hasYouTubeTap) return { label: 'YouTube', cls: 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/30' };
  if (s.hasMatchClick) return { label: 'Match Click', cls: 'bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]/30' };
  if (s.isHeartbeatOnly) return { label: 'Heartbeat', cls: 'bg-[#1A1C22] text-white/60 border-white/10' };
  return { label: s.isBounce ? '1-Step' : 'Browsed', cls: 'bg-[#DFFF00]/12 text-[#DFFF00] border-[#DFFF00]/35' };
}

export function SessionJourneyExplorer({
  sessions,
  includeHeartbeats,
  onToggleHeartbeats,
}: SessionJourneyExplorerProps) {
  const [search, setSearch] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(30);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);

  const filteredSessions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter(
      (s) =>
        s.deviceId.toLowerCase().includes(q) ||
        (s.deviceName || '').toLowerCase().includes(q) ||
        (s.country || '').toLowerCase().includes(q) ||
        (s.city || '').toLowerCase().includes(q) ||
        s.sessionId.toLowerCase().includes(q) ||
        s.events.some((e) => JSON.stringify(e.payload || {}).toLowerCase().includes(q)),
    );
  }, [sessions, search]);

  const visibleSessions = useMemo(
    () => filteredSessions.slice(0, visibleLimit),
    [filteredSessions, visibleLimit],
  );

  const activeSession = useMemo(() => {
    if (!filteredSessions.length) return null;
    return filteredSessions.find((s) => s.sessionId === selectedSessionId) || filteredSessions[0];
  }, [filteredSessions, selectedSessionId]);

  const heartbeatToggle = (
    <button
      type="button"
      onClick={onToggleHeartbeats}
      aria-pressed={includeHeartbeats}
      className={`min-h-10 px-3 rounded-xl text-xs font-semibold border transition cursor-pointer shrink-0 ${
        includeHeartbeats ? 'bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]/40' : 'bg-[#0A0A0C] text-white/60 border-white/10 hover:text-white'
      }`}
    >
      {includeHeartbeats ? 'Heartbeats on' : 'Events only'}
    </button>
  );

  return (
    <SectionCard title="Session journeys" subtitle={`${filteredSessions.length.toLocaleString()} sessions with device, country and app version`} action={heartbeatToggle}>
      <div className="relative">
        <Search className="w-4 h-4 text-white/60 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setVisibleLimit(30);
          }}
          placeholder="Search device, model, country, match or video"
          className="w-full min-h-12 bg-[#0A0A0C] border border-white/10 rounded-xl pl-9 pr-3 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#38BDF8]/40"
        />
      </div>

      {filteredSessions.length === 0 ? (
        <div className="p-8 text-center text-white/45 text-xs bg-[#0A0A0C]/40 rounded-xl border border-white/10">
          No sessions match current filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 space-y-2 max-h-[560px] overflow-y-auto pr-1">
            {visibleSessions.map((s) => {
              const isSelected = activeSession?.sessionId === s.sessionId;
              const isAndroid = s.platform === 'android';
              const badge = outcomeBadge(s);
              return (
                <button
                  key={s.sessionId}
                  type="button"
                  onClick={() => setSelectedSessionId(s.sessionId)}
                  className={`w-full text-left p-3 rounded-xl border transition space-y-1.5 ${
                    isSelected
                      ? 'bg-[#38BDF8]/10 border-[#38BDF8]/40 shadow-sm'
                      : 'bg-[#0A0A0C]/50 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold ${isAndroid ? 'bg-[#38BDF8]/20 text-[#38BDF8]' : 'bg-[#DFFF00]/12 text-[#DFFF00]'}`}>
                        {isAndroid ? <Smartphone className="w-3 h-3" /> : <Globe className="w-3 h-3" />}
                        {s.platform}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded text-xs border ${badge.cls}`}>{badge.label}</span>
                    </div>
                    <span className="text-xs text-white/60">{formatRelativeAge(s.startTime)}</span>
                  </div>

                  <div className="text-xs text-white/80 flex items-center justify-between gap-2">
                    <span className="truncate font-semibold">{s.deviceName || `${s.deviceId.slice(0, 14)}...`}</span>
                    <span className="text-white/60 shrink-0">{s.events.length} steps · {formatDuration(s.durationSec)}</span>
                  </div>

                  <div className="flex items-center justify-between text-xs text-white/45">
                    <span>{formatWibDateTime(s.startTime)}</span>
                    <span className="text-white/60">{s.country ? `${s.country}${s.city ? ` · ${s.city}` : ''}` : 'Global'}</span>
                  </div>
                </button>
              );
            })}

            {visibleLimit < filteredSessions.length && (
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + 30)}
                className="w-full py-2 rounded-lg bg-[#0A0A0C] hover:bg-white/10 border border-white/10 text-xs text-[#38BDF8] font-semibold flex items-center justify-center gap-1.5 transition"
              >
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Load More ({filteredSessions.length - visibleLimit} remaining)</span>
              </button>
            )}
          </div>

          <SessionPathwayPanel activeSession={activeSession} />
        </div>
      )}
    </SectionCard>
  );
}
