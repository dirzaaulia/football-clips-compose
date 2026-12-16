'use client';

import React, { useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { adminRenewWebSub } from '@/lib/api-gateway';
import { PipelineInfo, TelemetryEvent } from '../types';
import { TONE_CLASS } from '../theme';
import { WebSubPushCard } from './WebSubPushCard';
import { buildWebSubPushes } from './websubPushes';

interface WebSubPipelineViewProps {
  pipelineInfo?: PipelineInfo;
  events: TelemetryEvent[];
  channelIdToName?: Record<string, string>;
}

const FILTERS = ['ALL', 'LINKED', 'REJECTED', 'PUSH'] as const;
const NO_NAMES: Record<string, string> = {};

function FilterSwitch({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div role="tablist" className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#121316] border border-white/10">
      {FILTERS.map((ft) => (
        <button
          key={ft}
          type="button"
          role="tab"
          aria-selected={value === ft}
          onClick={() => onChange(ft)}
          className={`min-h-10 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            value === ft ? 'bg-[#DFFF00] text-black' : 'text-white/65 hover:text-white hover:bg-white/5'
          }`}
        >
          {ft}
        </button>
      ))}
    </div>
  );
}

export function WebSubPipelineView({ pipelineInfo, events, channelIdToName = NO_NAMES }: WebSubPipelineViewProps) {
  const [filterType, setFilterType] = useState<string>('ALL');
  const [isRenewing, setIsRenewing] = useState(false);
  const [renewMessage, setRenewMessage] = useState<string | null>(null);
  const pushes = useMemo(() => buildWebSubPushes(events, channelIdToName), [events, channelIdToName]);
  const shown = filterType === 'ALL' ? pushes : pushes.filter((p) => p.verdict === filterType);
  const channelCount = Object.keys(channelIdToName).length;
  const online = (pipelineInfo?.status || 'Online').toString();

  const renew = async () => {
    setIsRenewing(true);
    try {
      await adminRenewWebSub();
      setRenewMessage('Renewal sent');
    } catch (e) {
      setRenewMessage(`Renewal failed: ${e instanceof Error ? e.message : 'network error'}`);
    } finally {
      setIsRenewing(false);
      setTimeout(() => setRenewMessage(null), 5000);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 rounded-2xl bg-[#121316] border border-white/10 px-4 min-h-14">
        <span className={`w-2 h-2 rounded-full ${TONE_CLASS.ok.dot}`} />
        <span className="text-sm font-bold text-white">{online}</span>
        {channelCount > 0 && <span className="text-xs text-white/60">{channelCount} channels</span>}
        <span className="text-xs text-white/60">{pushes.length} videos</span>
        {renewMessage && <span className="text-xs text-white/70 truncate">{renewMessage}</span>}
        <button
          type="button"
          onClick={renew}
          disabled={isRenewing}
          aria-label="Renew channel subscriptions"
          title="Renew subscriptions"
          className="ml-auto w-12 min-h-12 grid place-items-center rounded-xl bg-[#0A0A0C] border border-white/10 text-[#DFFF00] hover:border-[#DFFF00]/40 disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${isRenewing ? 'animate-pulse' : ''}`} />
        </button>
      </div>
      <FilterSwitch value={filterType} onChange={setFilterType} />
      <div className="space-y-3">
        {shown.length === 0 ? (
          <div className="p-10 text-center text-white/55 text-sm bg-[#121316] rounded-2xl border border-white/10">
            No pushes in the current buffer.
          </div>
        ) : (
          shown.map((push) => <WebSubPushCard key={push.videoId} push={push} />)
        )}
      </div>
    </div>
  );
}
