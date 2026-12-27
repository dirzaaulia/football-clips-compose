'use client';

import React from 'react';
import { X } from 'lucide-react';
import { WebPitchPlay } from './WebPitchRadar';
import WebPitchGoalmouthHUD from './WebPitchGoalmouthHUD';
import { PitchViewMode } from './WebPitchRadarControls';
import { resolveShotOutcome } from './WebPitchShotMapOverlay';
import { calculateShotXg, calculateShotXgot } from './WebPitchXgHelper';

interface GoalmouthPayload {
  xgVal: number;
  xgotVal: number | null;
  outcomeLabel: string;
}

export function buildGoalmouthPayload(
  viewMode: PitchViewMode,
  selectedPlay: WebPitchPlay | null,
  isSelectedHome: boolean,
) {
  if (viewMode !== 'SHOTS' || !selectedPlay) return null;
  const xgVal = selectedPlay.xg ?? calculateShotXg(selectedPlay, isSelectedHome);
  const xgotVal = calculateShotXgot(xgVal, selectedPlay.goal_position_y);
  const outcomeLabel = resolveShotOutcome(selectedPlay).label;
  return { xgVal, xgotVal, outcomeLabel };
}

export function GoalmouthInspectorRow({
  selectedPlay,
  goalmouthPayload,
  plays,
  onSelectPlay,
  onClose,
}: {
  selectedPlay: WebPitchPlay;
  goalmouthPayload: GoalmouthPayload;
  plays: WebPitchPlay[];
  onSelectPlay: (play: WebPitchPlay | null) => void;
  onClose: () => void;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-[#0A0A0C] border border-white/10 p-3 text-xs font-tech">
      <ShotSummary play={selectedPlay} outcomeLabel={goalmouthPayload.outcomeLabel} onClose={onClose} />
      <div className="w-full sm:w-52 shrink-0">
        <WebPitchGoalmouthHUD
          goalPosY={selectedPlay.goal_position_y}
          outcomeLabel={goalmouthPayload.outcomeLabel}
          xg={goalmouthPayload.xgVal}
          xgot={goalmouthPayload.xgotVal}
          shots={plays}
          selectedShotId={selectedPlay.id}
          onSelectShot={onSelectPlay}
        />
      </div>
    </div>
  );
}

interface ShotSummaryProps {
  play: WebPitchPlay;
  outcomeLabel: string;
  onClose: () => void;
}

function ShotSummary({ play, outcomeLabel, onClose }: ShotSummaryProps) {
  return (
    <div className="space-y-1 min-w-0 flex-1">
      <div className="flex items-center justify-between gap-2">
        <p className="font-bold text-white truncate">
          {play.clock} • {play.player || 'Unknown'} ({outcomeLabel})
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close shot details"
          className="p-1 rounded-lg bg-white/5 hover:bg-white/15 text-white/70 hover:text-white transition cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <p className="text-xs text-white/70 line-clamp-2">{play.text}</p>
    </div>
  );
}
