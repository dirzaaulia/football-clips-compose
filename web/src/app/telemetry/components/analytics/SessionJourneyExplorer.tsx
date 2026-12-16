'use client';

import React, { useState, useMemo } from 'react';
import { Smartphone, Globe, Search, ChevronDown } from 'lucide-react';
import { EnrichedSession, formatDuration, formatRelativeAge, formatWibDateTime } from './analyticsHelper';
import { SessionPathwayPanel } from './SessionPathwayPanel';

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
  const [dateRange, setDateRange] = useState<'24h' | '7d' | '30d' | 'all'>('all');
  const [countryFilter, setCountryFilter] = useState<string>('ALL');
  const [visibleLimit, setVisibleLimit] = useState(30);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [nowMs] = useState(() => Date.now());

  const countries = useMemo(() => {
    const set = new Set<string>();
    sessions.forEach((s) => s.country && set.add(s.country));
    return Array.from(set).sort();
  }, [sessions]);

  const filteredSessions = useMemo(() => {
    const maxAgeMs =
      dateRange === '24h'
        ? 86_400_000
        : dateRange === '7d'
          ? 7 * 86_400_000
          : dateRange === '30d'
            ? 30 * 86_400_000
            : Infinity;
    const q = search.trim().toLowerCase();

    return sessions.filter((s) => {
      if (maxAgeMs < Infinity && nowMs - new Date(s.startTime).getTime() > maxAgeMs) return false;
      if (countryFilter !== 'ALL' && (s.country || 'Unknown') !== countryFilter) return false;
      if (!q) return true;
      return (
        s.deviceId.toLowerCase().includes(q) ||
        (s.deviceName || '').toLowerCase().includes(q) ||
        (s.country || '').toLowerCase().includes(q) ||
        (s.city || '').toLowerCase().includes(q) ||
        s.sessionId.toLowerCase().includes(q) ||
        s.events.some((e) => JSON.stringify(e.payload || {}).toLowerCase().includes(q))
      );
    });
  }, [sessions, dateRange, countryFilter, search, nowMs]);

  const visibleSessions = useMemo(
    () => filteredSessions.slice(0, visibleLimit),
    [filteredSessions, visibleLimit],
  );

  const activeSession = useMemo(() => {
    if (!filteredSessions.length) return null;
    return filteredSessions.find((s) => s.sessionId === selectedSessionId) || filteredSessions[0];
  }, [filteredSessions, selectedSessionId]);

  return (
    <div className="bg-[#121316] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/10">
        <div>
          <h4 className="text-xs font-bold font-mono text-white uppercase tracking-wider">
            Session Journey Explorer
          </h4>
          <p className="text-xs text-white/60 font-mono">
            Full chronological pathways enriched with device model, country &amp; app version
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onToggleHeartbeats}
            className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold border transition ${
              includeHeartbeats
                ? 'bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]/40'
                : 'bg-[#0A0A0C] text-white/60 border-white/10 hover:text-white'
            }`}
          >
            {includeHeartbeats ? 'Showing Heartbeats' : 'Events Only'}
          </button>
          <span className="text-xs font-mono text-[#38BDF8] font-semibold">
            {filteredSessions.length.toLocaleString()} Sessions
          </span>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-white/60 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setVisibleLimit(30);
            }}
            placeholder="Search device ID, model, country, match, video ID..."
            className="w-full bg-[#0A0A0C] border border-white/10 rounded-lg pl-8 pr-3 py-1.5 text-xs font-mono text-white placeholder:text-white/40 focus:outline-none focus:border-[#38BDF8]/40"
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {(['24h', '7d', '30d', 'all'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => {
                setDateRange(r);
                setVisibleLimit(30);
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold transition shrink-0 ${
                dateRange === r ? 'bg-[#38BDF8] text-[#0A0A0C]' : 'bg-[#0A0A0C] text-white/60 border border-white/10 hover:text-white'
              }`}
            >
              {r === 'all' ? 'All Time' : r.toUpperCase()}
            </button>
          ))}
          <select
            value={countryFilter}
            onChange={(e) => {
              setCountryFilter(e.target.value);
              setVisibleLimit(30);
            }}
            className="bg-[#0A0A0C] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-[#38BDF8]/40"
          >
            <option value="ALL">All Countries</option>
            {countries.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filteredSessions.length === 0 ? (
        <div className="p-8 text-center text-white/45 font-mono text-xs bg-[#0A0A0C]/40 rounded-xl border border-white/10">
          No sessions match current filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          <div className="md:col-span-5 space-y-2 max-h-[540px] overflow-y-auto pr-1">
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
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono font-bold ${isAndroid ? 'bg-[#38BDF8]/20 text-[#38BDF8]' : 'bg-[#DFFF00]/12 text-[#DFFF00]'}`}>
                        {isAndroid ? <Smartphone className="w-3 h-3" /> : <Globe className="w-3 h-3" />}
                        {s.platform}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded text-xs font-mono border ${badge.cls}`}>{badge.label}</span>
                    </div>
                    <span className="text-xs font-mono text-white/60">{formatRelativeAge(s.startTime)}</span>
                  </div>

                  <div className="text-xs font-mono text-white/80 flex items-center justify-between gap-2">
                    <span className="truncate font-semibold">{s.deviceName || `${s.deviceId.slice(0, 14)}...`}</span>
                    <span className="text-white/60 shrink-0">{s.events.length} steps · {formatDuration(s.durationSec)}</span>
                  </div>

                  <div className="flex items-center justify-between text-xs font-mono text-white/45">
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
                className="w-full py-2 rounded-lg bg-[#0A0A0C] hover:bg-white/10 border border-white/10 text-xs font-mono text-[#38BDF8] font-semibold flex items-center justify-center gap-1.5 transition"
              >
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Load More ({filteredSessions.length - visibleLimit} remaining)</span>
              </button>
            )}
          </div>

          <SessionPathwayPanel activeSession={activeSession} />
        </div>
      )}
    </div>
  );
}
