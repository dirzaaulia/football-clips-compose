'use client';

import React, { useState } from 'react';
import { adminOverrideMatch, adminReadTable } from '@/lib/api-gateway';
import { MatchCycleRun, MatchWaterfall } from '../types';
import { WaterfallSteps } from './WaterfallSteps';
import { ManualOverrideModal } from './ManualOverrideModal';
import { WaterfallHeader } from './WaterfallHeader';
import { mapTraceToCycleRun, type WaterfallTraceRow } from '../waterfallTraceHelper';
import { ChannelLookupMap } from '../mapperHelper';

interface WaterfallCardProps {
  waterfall: MatchWaterfall;
  channelLookup?: ChannelLookupMap;
  onOverrideSuccess?: () => void;
}

export function WaterfallCard({ waterfall, channelLookup, onOverrideSuccess }: WaterfallCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isOverrideOpen, setIsOverrideOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isReSearching, setIsReSearching] = useState(false);
  const [isReset, setIsReset] = useState(false);
  const [selectedCycleIdx, setSelectedCycleIdx] = useState(0);
  const [lazyCycles, setLazyCycles] = useState<MatchCycleRun[] | null>(null);

  const fetchLazyTraces = async () => {
    if (lazyCycles !== null) return;
    try {
      const rows = await adminReadTable<WaterfallTraceRow & { action?: string }>('worker_events', 400);
      const matching = rows
        .filter(
          (r) =>
            r.action === 'WATERFALL_TRACE' &&
            String((r.metadata as Record<string, unknown> | undefined)?.match_id ?? '') === waterfall.matchId,
        )
        .slice(0, 20);
      if (matching.length > 0) {
        const mapped = matching.map((r) => mapTraceToCycleRun(r, channelLookup));
        if (waterfall.status === 'LINKED' && mapped[0]?.status !== 'LINKED') {
          const linkedHead: MatchCycleRun =
            waterfall.cycles?.[0]?.status === 'LINKED'
              ? waterfall.cycles[0]
              : {
                  timestamp: waterfall.timestamp || 'Linked',
                  step1Channels: waterfall.step1Channels,
                  step2Candidates: waterfall.step2Candidates,
                  step3Verdicts: waterfall.step3Verdicts,
                  step4Outcome: waterfall.step4Outcome,
                  outcomeVideoId: waterfall.outcomeVideoId,
                  outcomeVideoUrl: waterfall.outcomeVideoUrl,
                  status: 'LINKED',
                };
          setLazyCycles([linkedHead, ...mapped]);
        } else {
          setLazyCycles(mapped);
        }
      }
    } catch (e) {
      console.warn('Failed lazy trace fetch', e);
    }
  };

  const cycles: MatchCycleRun[] =
    lazyCycles && lazyCycles.length > 0
      ? lazyCycles
      : waterfall.cycles && waterfall.cycles.length > 0
        ? waterfall.cycles
        : [
            {
              cycleId: undefined,
              timestamp: waterfall.timestamp || 'Recently',
              step1Channels: waterfall.step1Channels,
              step2Candidates: waterfall.step2Candidates,
              step3Verdicts: waterfall.step3Verdicts,
              step4Outcome: waterfall.step4Outcome,
              outcomeVideoId: waterfall.outcomeVideoId,
              outcomeVideoUrl: waterfall.outcomeVideoUrl,
              status: waterfall.status,
              stoppedAtStep: waterfall.stoppedAtStep,
              stoppedReason: waterfall.stoppedReason,
            },
          ];

  const activeCycle = cycles[selectedCycleIdx] || cycles[0];
  const isLinked =
    !isReset &&
    (activeCycle.status === 'LINKED' || (selectedCycleIdx === 0 && waterfall.status === 'LINKED'));
  const isCooldown = !isReset && activeCycle.status === 'COOLDOWN';

  const handleCopyCardJson = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(JSON.stringify(waterfall, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleReSearch = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isReSearching) return;
    setIsReSearching(true);
    try {
      await adminOverrideMatch(waterfall.matchId, '');
      setIsReset(true);
      onOverrideSuccess?.();
    } catch (err) {
      console.error('Failed to queue re-search:', err);
    } finally {
      setIsReSearching(false);
    }
  };

  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-xl transition-all duration-200">
      <WaterfallHeader
        waterfall={waterfall}
        activeCycle={activeCycle}
        isOpen={isOpen}
        isLinked={isLinked}
        isCooldown={isCooldown}
        isReset={isReset}
        isReSearching={isReSearching}
        copied={copied}
        onToggle={() => {
          const next = !isOpen;
          setIsOpen(next);
          if (next) void fetchLazyTraces();
        }}
        onReSearch={handleReSearch}
        onCopyJson={handleCopyCardJson}
      />

      {isOpen && (
        <div className="px-3.5 sm:px-4 pb-4 pt-2 border-t border-slate-800/80 bg-slate-950/40 rounded-b-xl">
          <WaterfallSteps
            cycle={activeCycle}
            matchId={waterfall.matchId}
            matchTitle={waterfall.title}
            waterfall={waterfall}
            cycles={cycles}
            selectedCycleIdx={selectedCycleIdx}
            onSelectCycle={setSelectedCycleIdx}
            onOpenOverride={() => setIsOverrideOpen(true)}
          />
        </div>
      )}

      {isOverrideOpen && (
        <ManualOverrideModal
          isOpen={isOverrideOpen}
          matchId={waterfall.matchId}
          matchTitle={waterfall.title}
          onClose={() => setIsOverrideOpen(false)}
          onSuccess={() => {
            setIsOverrideOpen(false);
            onOverrideSuccess?.();
          }}
        />
      )}
    </div>
  );
}
