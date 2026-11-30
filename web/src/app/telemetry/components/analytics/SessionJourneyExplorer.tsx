'use client';

import React, { useState, useMemo } from 'react';
import {
  Smartphone,
  Globe,
  Clock,
  Search,
  MapPin,
  Cpu,
  ChevronDown,
} from 'lucide-react';
import {
  EnrichedSession,
  formatDuration,
  formatRelativeAge,
  formatWibDateTime,
} from './analyticsHelper';
import { formatEventNarrative } from './SessionEventFormatter';

interface SessionJourneyExplorerProps {
  sessions: EnrichedSession[];
  includeHeartbeats: boolean;
  onToggleHeartbeats: () => void;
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

  const countries = useMemo(() => {
    const set = new Set<string>();
    sessions.forEach((s) => s.country && set.add(s.country));
    return Array.from(set).sort();
  }, [sessions]);

  const filteredSessions = useMemo(() => {
    const now = Date.now();
    const maxAgeMs =
      dateRange === '24h' ? 86_400_000 : dateRange === '7d' ? 7 * 86_400_000 : dateRange === '30d' ? 30 * 86_400_000 : Infinity;
    const q = search.trim().toLowerCase();

    return sessions.filter((s) => {
      if (maxAgeMs < Infinity && now - new Date(s.startTime).getTime() > maxAgeMs) return false;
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
  }, [sessions, dateRange, countryFilter, search]);

  const visibleSessions = useMemo(
    () => filteredSessions.slice(0, visibleLimit),
    [filteredSessions, visibleLimit],
  );

  const activeSession = useMemo(() => {
    if (!filteredSessions.length) return null;
    return filteredSessions.find((s) => s.sessionId === selectedSessionId) || filteredSessions[0];
  }, [filteredSessions, selectedSessionId]);

  const outcomeBadge = (s: EnrichedSession) => {
    if (s.hasVideoPlay) return { label: 'Video Played', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' };
    if (s.hasYouTubeTap) return { label: 'YouTube', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' };
    if (s.hasMatchClick) return { label: 'Match Click', cls: 'bg-purple-500/15 text-purple-300 border-purple-500/30' };
    if (s.isHeartbeatOnly) return { label: 'Heartbeat', cls: 'bg-slate-800 text-slate-400 border-slate-700' };
    return { label: s.isBounce ? '1-Step' : 'Browsed', cls: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30' };
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800">
        <div>
          <h4 className="text-xs font-bold font-mono text-slate-100 uppercase tracking-wider">
            Session Journey Explorer
          </h4>
          <p className="text-[11px] text-slate-400 font-mono">
            Full chronological pathways enriched with device model, country & app version
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onToggleHeartbeats}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border transition ${
              includeHeartbeats
                ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            {includeHeartbeats ? 'Showing Heartbeats' : 'Events Only'}
          </button>
          <span className="text-xs font-mono text-cyan-400 font-semibold">
            {filteredSessions.length.toLocaleString()} Sessions
          </span>
        </div>
      </div>

      {/* Explorer Filters */}
      <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setVisibleLimit(30); }}
            placeholder="Search device ID, model, country, match, video ID..."
            className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs font-mono text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {(['24h', '7d', '30d', 'all'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => { setDateRange(r); setVisibleLimit(30); }}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-mono font-semibold transition shrink-0 ${
                dateRange === r ? 'bg-cyan-600 text-white' : 'bg-slate-950 text-slate-400 border border-slate-800 hover:text-slate-200'
              }`}
            >
              {r === 'all' ? 'All Time' : r.toUpperCase()}
            </button>
          ))}
          <select
            value={countryFilter}
            onChange={(e) => { setCountryFilter(e.target.value); setVisibleLimit(30); }}
            className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-[11px] font-mono text-slate-200 focus:outline-none focus:border-cyan-500"
          >
            <option value="ALL">All Countries</option>
            {countries.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      {filteredSessions.length === 0 ? (
        <div className="p-8 text-center text-slate-500 font-mono text-xs bg-slate-950/40 rounded-xl border border-slate-800">
          No sessions match current filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          {/* Left: Paginated Session Picker */}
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
                      ? 'bg-cyan-500/10 border-cyan-500/40 shadow-sm'
                      : 'bg-slate-950/50 border-slate-800/80 hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold ${isAndroid ? 'bg-cyan-500/20 text-cyan-400' : 'bg-indigo-500/20 text-indigo-400'}`}>
                        {isAndroid ? <Smartphone className="w-3 h-3" /> : <Globe className="w-3 h-3" />}
                        {s.platform}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400">{formatRelativeAge(s.startTime)}</span>
                  </div>

                  <div className="text-[11px] font-mono text-slate-300 flex items-center justify-between gap-2">
                    <span className="truncate font-semibold">{s.deviceName || `${s.deviceId.slice(0, 14)}...`}</span>
                    <span className="text-slate-400 shrink-0">{s.events.length} steps · {formatDuration(s.durationSec)}</span>
                  </div>

                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                    <span>{formatWibDateTime(s.startTime)}</span>
                    <span className="text-slate-400">{s.country ? `${s.country}${s.city ? ` · ${s.city}` : ''}` : 'Global'}</span>
                  </div>
                </button>
              );
            })}

            {visibleLimit < filteredSessions.length && (
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + 30)}
                className="w-full py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-mono text-cyan-400 font-semibold flex items-center justify-center gap-1.5 transition"
              >
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Load More ({filteredSessions.length - visibleLimit} remaining)</span>
              </button>
            )}
          </div>

          {/* Right: Chronological Pathway Timeline */}
          <div className="md:col-span-7 bg-slate-950/60 rounded-xl p-4 border border-slate-800/80 space-y-4 max-h-[540px] overflow-y-auto">
            {activeSession && (
              <div className="space-y-4">
                <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800 space-y-2 text-[11px] font-mono">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-slate-100 font-bold text-xs">
                      {activeSession.deviceName || 'Device'} ({activeSession.events.length} Actions · {formatDuration(activeSession.durationSec)})
                    </span>
                    <span className="text-cyan-400">{formatWibDateTime(activeSession.startTime)}</span>
                  </div>
                  <div className="flex items-center gap-3 flex-wrap text-slate-400">
                    <span className="inline-flex items-center gap-1"><Cpu className="w-3 h-3 text-slate-500" /> {activeSession.deviceId}</span>
                    {activeSession.appVersion && <span>v{activeSession.appVersion}</span>}
                    {activeSession.country && (
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <MapPin className="w-3 h-3" /> {activeSession.country}{activeSession.city ? `, ${activeSession.city}` : ''}
                      </span>
                    )}
                  </div>
                </div>

                <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-800">
                  {activeSession.events.map((ev, idx) => {
                    const { title, subtitle, Icon, color } = formatEventNarrative(ev);
                    return (
                      <div key={`${ev.id}-${idx}`} className="relative">
                        <div className={`absolute -left-6 top-1 p-1 rounded-full border ${color}`}>
                          <Icon className="w-2.5 h-2.5" />
                        </div>
                        <div className="space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold text-slate-200">{title}</p>
                            <span className="text-[10px] font-mono text-slate-500 shrink-0">{formatWibDateTime(ev.created_at)}</span>
                          </div>
                          {subtitle && <p className="text-[11px] font-mono text-slate-400">{subtitle}</p>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
