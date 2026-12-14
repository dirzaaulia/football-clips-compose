'use client';

import React from 'react';
import { Globe, Film } from 'lucide-react';
import { CandidateDetail } from '../types';

interface CandidatePreviewGridProps {
  candidates?: CandidateDetail[];
  fallbackCandidates: string[];
}

export function CandidatePreviewGrid({
  candidates = [],
  fallbackCandidates = [],
}: CandidatePreviewGridProps) {
  if (candidates.length > 0) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {candidates.map((c, idx) => {
          const isGoodReach = (c.watchabilityPct ?? 100) >= 90;
          return (
            <div
              key={c.videoId || idx}
              className="p-2.5 rounded-lg bg-[#121316] border border-white/10 hover:border-white/25 transition space-y-1.5"
            >
              <div className="flex items-start justify-between gap-1.5">
                <span className="text-xs font-semibold text-white line-clamp-2 leading-tight">
                  {c.title}
                </span>
                <span className="shrink-0 px-1.5 py-0.5 rounded text-xs font-mono bg-[#1A1C22] text-white/60 border border-white/10">
                  {c.duration ? `${Math.round(c.duration)}s` : 'Video'}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs font-mono text-white/60 pt-1 border-t border-white/10">
                <span className="truncate max-w-[140px] text-[#DFFF00]">
                  {c.channel}
                </span>
                <div className="flex items-center gap-1.5">
                  {c.source && (
                    <span className="px-1.5 py-0.2 rounded text-xs font-semibold bg-[#1A1C22] text-cyan-300 border border-white/10">
                      {c.source === 'RSS' ? 'RSS' : c.source === 'API' ? 'YouTube API' : c.source === 'WEBSUB' ? 'WebSub' : c.source}
                    </span>
                  )}
                  <span
                    className={`inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-xs font-bold border ${
                      isGoodReach
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                        : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                    }`}
                  >
                    <Globe className="w-2.5 h-2.5" />
                    <span>{(c.watchabilityPct ?? 100).toFixed(0)}%</span>
                  </span>
                  {c.isEmbeddable && (
                    <span className="text-white/45" title="Embeddable">
                      <Film className="w-3 h-3" />
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-1">
      {fallbackCandidates.map((cand, idx) => (
        <div key={idx} className="p-2 rounded bg-[#121316] border border-white/10 text-white/80 text-xs font-mono">
          {cand}
        </div>
      ))}
    </div>
  );
}
