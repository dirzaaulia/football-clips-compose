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
  return v.percentage >= 100 ? '0 blocked' : `${v.allowedCount}/249 countries`;
}

function SourceCard({ video }: { video: VideoRegionCoverage }) {
  const isPrimary = video.role === 'PRIMARY';
  const isGood = video.percentage >= 95;

  return (
    <div
      className={`p-3 rounded-lg border space-y-1.5 text-xs font-mono ${
        isPrimary
          ? 'bg-[#121316]/80 border-white/10'
          : 'bg-[#38BDF8]/20 border-[#38BDF8]/30'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`px-1.5 py-0.5 rounded text-xs font-bold border ${
            isPrimary
              ? 'bg-[#DFFF00]/12 text-[#DFFF00] border-[#DFFF00]/35'
              : 'bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]/30'
          }`}
        >
          {video.role}
        </span>
        {!isPrimary && (video.newlyUnlockedCount ?? 0) > 0 ? (
          <span className="px-1.5 py-0.5 rounded text-xs font-bold bg-[#DFFF00]/15 text-[#DFFF00] border border-[#DFFF00]/30">
            +{video.newlyUnlockedCount} unlocked
          </span>
        ) : (
          <span
            className={`font-bold text-xs ${
              isGood ? 'text-[#DFFF00]' : 'text-[#F59E0B]'
            }`}
          >
            {video.percentage}% ({video.allowedCount}/249)
          </span>
        )}
      </div>

      <div className="font-sans font-semibold text-white truncate">
        {video.channelHandle || 'Official Channel'}
      </div>

      <div className="flex items-center justify-between gap-2 text-xs text-white/60">
        <a
          href={`https://youtu.be/${video.videoId}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 hover:text-[#DFFF00] transition truncate"
        >
          <span>{video.videoId}</span>
          <ExternalLink className="w-3 h-3 shrink-0 text-white/45" />
          {video.source && <span className="text-white/45">· {video.source}</span>}
        </a>
        <span className="truncate text-right">{formatRegionNote(video)}</span>
      </div>
    </div>
  );
}

export function AvailabilityBreakdownDeck({ availability }: AvailabilityBreakdownDeckProps) {
  const totalCountries = availability.totalCountriesCount ?? 249;
  const totalAllowed = availability.totalAllowedCount ?? Math.round((availability.percentage / 100) * totalCountries);
  const primary = availability.videoBreakdowns.find((v) => v.role === 'PRIMARY') || availability.videoBreakdowns[0];
  const backup = availability.videoBreakdowns.find((v) => v.role === 'BACKUP');
  const needsBackup = !backup && totalAllowed < totalCountries;
  const isFull = availability.percentage >= 99;

  const primaryWidth = primary ? Math.min(100, (primary.allowedCount / totalCountries) * 100) : 0;
  const backupDeltaWidth = backup
    ? Math.max(0, Math.min(100 - primaryWidth, ((totalAllowed - (primary?.allowedCount ?? 0)) / totalCountries) * 100))
    : 0;
  const blockedWidth = Math.max(0, 100 - primaryWidth - backupDeltaWidth);

  return (
    <div className="space-y-3 p-3.5 rounded-xl bg-[#0A0A0C]/80 border border-white/10">
      {/* Total Cumulative Summary Header */}
      <div className="flex items-center justify-between gap-2 flex-wrap text-xs font-mono">
        <div className="flex items-center gap-2 text-white font-bold">
          <Globe className="w-3.5 h-3.5 text-[#DFFF00]" />
          <span>TOTAL CUMULATIVE AVAILABILITY</span>
          {backup && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-xs bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/30">
              <Layers className="w-2.5 h-2.5" />
              <span>Primary + Backup</span>
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-white/60">
            {totalAllowed}/{totalCountries} countries
          </span>
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold border ${
              isFull
                ? 'bg-[#DFFF00]/15 text-[#DFFF00] border-[#DFFF00]/30'
                : 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/30'
            }`}
          >
            {isFull ? <CheckCircle2 className="w-3 h-3" /> : <ShieldAlert className="w-3 h-3" />}
            <span>{availability.percentage}% Total</span>
          </span>
          {!isFull && availability.ceilingLabel && (
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-bold border ${
                availability.ceilingStatus === 'UNREACHABLE_99'
                  ? 'bg-[#FF2E4D]/15 text-[#FF6B81] border-[#FF2E4D]/35'
                  : 'bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]/35'
              }`}
            >
              {availability.ceilingLabel}
            </span>
          )}
        </div>
      </div>

      {/* 3-Segment Progress Bar: Primary (Emerald) + Backup Delta (Cyan) + Blocked (Rose) */}
      <div className="w-full h-2 rounded-full bg-[#1A1C22] overflow-hidden flex">
        <div className="h-full bg-[#DFFF00] transition-all" style={{ width: `${primaryWidth}%` }} />
        {backupDeltaWidth > 0 && (
          <div className="h-full bg-[#38BDF8] transition-all" style={{ width: `${Math.max(1.5, backupDeltaWidth)}%` }} />
        )}
        {blockedWidth > 0 && (
          <div className="h-full bg-[#FF2E4D]/75 transition-all" style={{ width: `${Math.max(1.5, blockedWidth)}%` }} />
        )}
      </div>

      {/* Side-by-Side Primary & Backup Source Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {primary && <SourceCard video={primary} />}

        {backup ? (
          <SourceCard video={backup} />
        ) : needsBackup ? (
          <div className="p-3 rounded-lg bg-[#F59E0B]/15 border border-[#F59E0B]/30 border-dashed space-y-1.5 text-xs font-mono">
            <div className="flex items-center justify-between gap-2">
              <span className="px-1.5 py-0.5 rounded text-xs font-bold bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/30">
                BACKUP
              </span>
              {availability.nextCheckEta && !availability.isExhausted && (
                <span className="inline-flex items-center gap-1 text-[#38BDF8] text-xs">
                  <Clock className="w-3 h-3" />
                  <span>{availability.nextCheckEta}</span>
                </span>
              )}
            </div>
            <div className="font-sans font-medium text-white">
              {availability.isExhausted
                ? 'No complementary regional backup found'
                : 'Searching regional backup for blocked markets'}
            </div>
            <div className="text-xs text-white/60 truncate">
              {primary?.blockedCountries?.length
                ? `Target: ${primary.blockedCountries.slice(0, 8).join(', ')}`
                : `Missing: ${availability.missingTargetMarkets.slice(0, 6).join(', ') || 'Restricted regions'}`}
            </div>
          </div>
        ) : (
          <div className="p-3 rounded-lg bg-[#121316]/40 border border-white/10 border-dashed flex items-center justify-center text-xs font-mono text-white/45">
            No backup required — Primary is 100% Worldwide
          </div>
        )}
      </div>
    </div>
  );
}
