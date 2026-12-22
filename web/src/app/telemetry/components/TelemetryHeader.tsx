'use client';

import React, { useState, useEffect } from 'react';
import { RefreshCw, Play, Pause, Trash2, BookOpen, Download } from 'lucide-react';

interface TelemetryHeaderProps {
  onRefresh: () => void;
  isRefreshing: boolean;
  autoRefreshInterval: number;
  setAutoRefreshInterval: (interval: number) => void;
  lastUpdated?: string;
  onExportJson?: () => void;
  onClearLogs?: () => void;
  isClearingLogs?: boolean;
  onOpenTaxonomy?: () => void;
}

function useLiveWibClock() {
  const [timeWib, setTimeWib] = useState('');
  useEffect(() => {
    const fmt = () =>
      new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Jakarta',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }).format(new Date()) + ' WIB';
    const init = setTimeout(() => setTimeWib(fmt()), 0);
    const id = setInterval(() => setTimeWib(fmt()), 1000);
    return () => {
      clearTimeout(init);
      clearInterval(id);
    };
  }, []);
  return timeWib;
}

export function TelemetryHeader({
  onRefresh,
  isRefreshing,
  autoRefreshInterval,
  setAutoRefreshInterval,
  lastUpdated,
  onExportJson,
  onClearLogs,
  isClearingLogs,
  onOpenTaxonomy,
}: TelemetryHeaderProps) {
  const timeWib = useLiveWibClock();
  const [countdown, setCountdown] = useState(autoRefreshInterval);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (autoRefreshInterval === 0) return;
    let remaining = autoRefreshInterval;
    const timer = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        onRefresh();
        remaining = autoRefreshInterval;
      }
      setCountdown(remaining);
    }, 1000);
    return () => clearInterval(timer);
  }, [autoRefreshInterval, onRefresh]);

  const handleExport = () => {
    if (!onExportJson) return;
    onExportJson();
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <header className="bg-[#121316] border border-white/10 rounded-2xl px-4 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-[#DFFF00] text-[#0A0A0C] flex items-center justify-center font-scoreboard text-xl tracking-wider shrink-0">
          FC
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <h1 className="font-scoreboard text-2xl sm:text-3xl tracking-wider text-white uppercase leading-none">
              Operations Console
            </h1>
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-tech font-bold border ${
              autoRefreshInterval === 0
                ? 'bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/30'
                : 'bg-[#DFFF00]/10 text-[#DFFF00] border-[#DFFF00]/30'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${autoRefreshInterval === 0 ? 'bg-[#F59E0B]' : 'bg-[#DFFF00]'}`} />
              {autoRefreshInterval === 0 ? 'PAUSED' : 'LIVE'}
            </span>
          </div>
          <p className="text-xs font-tech text-white/55 mt-1">
            {timeWib || '--:--:-- WIB'}{lastUpdated ? ` · Synced ${lastUpdated}` : ''}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => setAutoRefreshInterval(autoRefreshInterval === 0 ? 60 : 0)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-tech font-semibold bg-[#0A0A0C] hover:bg-white/10 text-white/80 border border-white/10 transition cursor-pointer"
        >
          {autoRefreshInterval === 0 ? <Play className="w-3.5 h-3.5 text-[#DFFF00]" /> : <Pause className="w-3.5 h-3.5 text-[#F59E0B]" />}
          <span>{autoRefreshInterval === 0 ? 'Auto Paused' : `Auto ${countdown}s`}</span>
        </button>

        {onOpenTaxonomy && (
          <button
            type="button"
            onClick={onOpenTaxonomy}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-tech font-semibold bg-[#0A0A0C] hover:bg-white/10 text-white/80 border border-white/10 transition cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>Taxonomy</span>
          </button>
        )}

        {onExportJson && (
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-tech font-semibold bg-[#0A0A0C] hover:bg-white/10 text-white/80 border border-white/10 transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{copied ? 'Copied' : 'Export'}</span>
          </button>
        )}

        {onClearLogs && (
          <button
            type="button"
            onClick={onClearLogs}
            disabled={isClearingLogs}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-tech font-semibold bg-[#0A0A0C] hover:bg-[#FF2E4D]/15 text-[#FF2E4D] border border-[#FF2E4D]/30 transition disabled:opacity-50 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{isClearingLogs ? 'Clearing...' : 'Clear'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-tech font-black uppercase tracking-wider bg-[#DFFF00] hover:bg-[#cbe600] text-[#0A0A0C] transition disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-pulse' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>
    </header>
  );
}
