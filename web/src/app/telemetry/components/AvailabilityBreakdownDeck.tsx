'use client';

import React from 'react';
import { Globe, ExternalLink, Layers, Clock, CheckCircle2, ShieldAlert } from 'lucide-react';
import { CumulativeAvailability, VideoRegionCoverage } from '../types';

interface AvailabilityBreakdownDeckProps {
  availability: CumulativeAvailability;
}

function formatRegionNote(v: VideoRegionCoverage): string {
  if (v.blockedCountries && v.blockedCountries.length > 0) {
    const sample = v.blockedCountries.slice(0, 6).join(', ');
    const more = v.blockedCountries.length > 6 ? ` +${v.blockedCountries.length - 6}` : '';
    return `Blocked: ${sample}${more}`;
  }
  if (v.allowedCountries && v.allowedCountries.length > 0) {
    const sample = v.allowedCountries.slice(0, 6).join(', ');
    const more = v.allowedCountries.length > 6 ? ` +${v.allowedCountries.length - 6}` : '';
    return `Allowed: ${sample}${more}`;
  }
  return v.percentage >= 100 ? 'Unrestricted Worldwide' : `${v.allowedCount}/249 countries`;
}

function SourceRow({ video }: { video: VideoRegionCoverage }) {
  const isPrimary = video.role === 'PRIMARY';
  const isGood = video.percentage >= 95;

  return (
    <div className="p-2.5 rounded-lg bg-slate-900/90 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono">
      <div className="flex items-center gap-2 min-w-0 flex-wrap">
        <span
          className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
            isPrimary
              ? 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30'
              : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
          }`}
        >
          {video.role}
        </span>
        <a
          href={`https://youtu.be/${video.videoId}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-slate-200 hover:text-indigo-300 font-semibold transition"
        >
          <span>{video.videoId}</span>
          <ExternalLink className="w-3 h-3 text-slate-500" />
        </a>
        {video.channelHandle && (
          <span className="text-slate-400 truncate max-w-[160px]">{video.channelHandle}</span>
        )}
        {video.source && (
          <span className="px-1.5 py-0.2 rounded text-[10px] bg-slate-800 text-slate-300 border border-slate-700">
            {video.source}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0 flex-wrap">
        <span className="text-[10px] text-slate-400">{formatRegionNote(video)}</span>
        <span
          className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
            isGood
              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
              : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
          }`}
        >
          {video.percentage}% ({video.allowedCount}/249)
        </span>
        {!isPrimary && (video.newlyUnlockedCount ?? 0) > 0 && (
          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
            +{video.newlyUnlockedCount} unlocked
          </span>
        )}
      </div>
    </div>
  );
}

export function AvailabilityBreakdownDeck({ availability }: AvailabilityBreakdownDeckProps) {
  const totalCountries = availability.totalCountriesCount ?? 249;
  const totalAllowed = availability.totalAllowedCount ?? Math.round((availability.percentage / 100) * totalCountries);
  const hasBackup = availability.videoBreakdowns.some((v) => v.role === 'BACKUP');
  const needsBackup = !hasBackup && totalAllowed < totalCountries;
  const isFull = availability.percentage >= 99;

  return (
    <div className="space-y-2.5 p-3 rounded-xl bg-slate-950/80 border border-slate-800/90">
      {/* Total Cumulative Summary Header */}
      <div className="flex items-center justify-between gap-2 flex-wrap text-xs font-mono">
        <div className="flex items-center gap-1.5 text-slate-200 font-bold">
          <Globe className="w-3.5 h-3.5 text-emerald-400" />
          <span>Total Availability</span>
          {hasBackup && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
              <Layers className="w-2.5 h-2.5" />
              <span>Primary + Backup</span>
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-slate-400">
            {totalAllowed}/{totalCountries} countries
          </span>
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold border ${
              isFull
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
            }`}
          >
            {isFull ? <CheckCircle2 className="w-3 h-3" /> : <ShieldAlert className="w-3 h-3" />}
            <span>{availability.percentage}% Total</span>
          </span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${isFull ? 'bg-emerald-400' : 'bg-amber-400'}`}
          style={{ width: `${Math.min(100, Math.max(0, availability.percentage))}%` }}
        />
      </div>

      {/* Per-Video Source Breakdown (Primary & Backup) */}
      <div className="space-y-1.5 pt-0.5">
        {availability.videoBreakdowns.map((video) => (
          <SourceRow key={`${video.role}-${video.videoId}`} video={video} />
        ))}

        {needsBackup && (
          <div className="p-2 rounded-lg bg-amber-950/20 border border-amber-800/30 flex items-center justify-between gap-2 text-[11px] font-mono text-amber-300">
            <div className="flex items-center gap-1.5">
              <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-500/15 border border-amber-500/30">
                BACKUP
              </span>
              <span>
                {availability.isExhausted
                  ? 'No complementary regional backup found (sweeps exhausted)'
                  : 'Searching for complementary regional backup for blocked countries'}
              </span>
            </div>
            {availability.nextCheckEta && !availability.isExhausted && (
              <span className="inline-flex items-center gap-1 text-sky-400 shrink-0">
                <Clock className="w-3 h-3" />
                <span>{availability.nextCheckEta}</span>
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
