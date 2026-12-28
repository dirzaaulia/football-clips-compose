'use client';

import React, { useEffect, useState } from 'react';
import { AlertOctagon, CheckCircle2, Copy, Check, ChevronDown } from 'lucide-react';
import { adminReadTable } from '@/lib/api-gateway';
import { formatWibDateTime } from './analyticsHelper';
import { SectionCard } from './SectionCard';

interface CrashRow {
  id: number;
  device_id?: string;
  platform: string;
  app_version?: string;
  error_type: string;
  error_message: string;
  created_at: string;
}

function crashClipboardText(crash: CrashRow): string {
  return [
    `[${crash.platform.toUpperCase()}] ${crash.error_type}${crash.app_version ? ` v${crash.app_version}` : ''}`,
    `Time: ${formatWibDateTime(crash.created_at)}`,
    crash.device_id ? `Device: ${crash.device_id}` : '',
    `Message:\n${crash.error_message}`,
  ].filter(Boolean).join('\n');
}

function CrashReportItem({ crash }: { crash: CrashRow }) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    void navigator.clipboard.writeText(crashClipboardText(crash));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="p-3 rounded-xl bg-[#0A0A0C] border border-[#FF2E4D]/25 space-y-2 text-xs ">
      <div className="flex items-start justify-between gap-3">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex-1 min-w-0 text-left flex items-start gap-2 cursor-pointer"
        >
          <CrashSummary crash={crash} expanded={expanded} />
          <ChevronDown className={`w-4 h-4 text-white/50 shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </button>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 text-xs shrink-0 cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-[#DFFF00]" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      {expanded && (
        <pre className="p-3 rounded-lg bg-[#121316] border border-white/10 font-mono text-xs text-white/85 whitespace-pre-wrap break-all select-text overflow-x-auto">
          {crash.error_message}
        </pre>
      )}
    </div>
  );
}

export function CrashReportsPanel() {
  const [crashes, setCrashes] = useState<CrashRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    adminReadTable<CrashRow>('app_crashes', 15)
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data)) setCrashes(data);
        setLoadError(null);
      })
      .catch((err: unknown) => {
        if (active) setLoadError(err instanceof Error ? err.message : 'Failed to load crash reports');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  return (
    <SectionCard title="Crash reports" subtitle={`${crashes.length} recent app and web errors. Open a row to inspect and copy.`}>
      <CrashReportsBody crashes={crashes} loading={loading} loadError={loadError} />
    </SectionCard>
  );
}

function CrashReportsBody({ crashes, loading, loadError }: { crashes: CrashRow[]; loading: boolean; loadError: string | null }) {
  if (loading) return <div className="h-16 rounded-xl bg-[#0A0A0C] border border-white/10 animate-pulse" />;
  if (loadError) {
    return (
      <div className="p-3 rounded-xl bg-[#FF2E4D]/10 border border-[#FF2E4D]/35 flex items-center gap-2 text-xs text-[#FF2E4D]">
        <AlertOctagon className="w-4 h-4 shrink-0" /><span>Unable to load crash reports: {loadError}</span>
      </div>
    );
  }
  if (crashes.length === 0) {
    return (
      <div className="p-3 rounded-xl bg-[#DFFF00]/10 border border-[#DFFF00]/30 flex items-center gap-2 text-xs text-[#DFFF00]">
        <CheckCircle2 className="w-4 h-4 shrink-0" /><span>No crashes or unhandled client errors recorded.</span>
      </div>
    );
  }
  return (
    <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
      {crashes.map((c) => <CrashReportItem key={c.id} crash={c} />)}
    </div>
  );
}

function CrashSummary({ crash, expanded }: { crash: CrashRow; expanded: boolean }) {
  return (
    <>
      <AlertOctagon className="w-4 h-4 text-[#FF2E4D] shrink-0 mt-0.5" />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-[#FF2E4D]">{crash.error_type}</span>
          <span className="px-2 py-0.5 rounded bg-white/10 text-white/80 text-xs">{crash.platform}</span>
          {crash.app_version && <span className="text-white/50">v{crash.app_version}</span>}
          <span className="text-white/45">{formatWibDateTime(crash.created_at)}</span>
        </div>
        {!expanded && (
          <p className="text-white/75 line-clamp-2 break-words">{crash.error_message}</p>
        )}
      </div>
    </>
  );
}
