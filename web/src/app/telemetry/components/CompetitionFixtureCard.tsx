import React, { useState } from 'react';
import {
  Calendar,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

export interface FixtureItem {
  id: string;
  home: string;
  away: string;
  competition: string;
  utc_date?: string;
  status: string;
  round?: string | number;
}

export interface GroupedCompetitionFixtures {
  competition: string;
  fixtures: FixtureItem[];
}

interface CompetitionFixtureCardProps {
  group: GroupedCompetitionFixtures;
}

export function CompetitionFixtureCard({ group }: CompetitionFixtureCardProps) {
  const [expanded, setExpanded] = useState(true);
  const [copiedComp, setCopiedComp] = useState(false);
  const [copiedFixtureId, setCopiedFixtureId] = useState<string | null>(null);

  const handleCopyComp = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(JSON.stringify(group, null, 2));
    setCopiedComp(true);
    setTimeout(() => setCopiedComp(false), 2000);
  };

  const handleCopyFixture = (fix: FixtureItem) => {
    navigator.clipboard.writeText(JSON.stringify(fix, null, 2));
    setCopiedFixtureId(fix.id);
    setTimeout(() => setCopiedFixtureId(null), 2000);
  };

  const formatWib = (utcDate?: string) => {
    if (!utcDate) return 'TBD WIB';
    try {
      const d = new Date(utcDate);
      if (isNaN(d.getTime())) return 'TBD WIB';
      const datePart = d.toLocaleDateString('en-GB', {
        timeZone: 'Asia/Jakarta',
        weekday: 'short',
        day: '2-digit',
        month: 'short',
      });
      const timePart = d.toLocaleTimeString('id-ID', {
        timeZone: 'Asia/Jakarta',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
      return `${datePart}, ${timePart} WIB`;
    } catch {
      return 'TBD WIB';
    }
  };

  return (
    <div className="bg-[#121316]/90 border border-white/10 rounded-xl overflow-hidden shadow-sm hover:border-white/25 transition">
      {/* Competition Header */}
      <div
        onClick={() => setExpanded(!expanded)}
        className="p-4 cursor-pointer flex items-center justify-between gap-3 bg-[#121316]/60 hover:bg-white/10 select-none"
      >
        <div className="flex items-center gap-3 min-w-0">
          <Calendar className="w-5 h-5 text-[#DFFF00] shrink-0" />
          <div>
            <h4 className="text-sm font-bold text-white truncate">{group.competition}</h4>
            <p className="text-xs font-mono text-white/60">
              {group.fixtures.length} upcoming match{group.fixtures.length === 1 ? '' : 'es'} ingested
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-[#DFFF00]/12 text-[#DFFF00] border border-[#DFFF00]/35">
            {group.fixtures.length} Fixtures
          </span>

          <button
            onClick={handleCopyComp}
            title="Copy competition fixtures JSON"
            className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 border border-white/10"
          >
            {copiedComp ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>

          <div className="text-white/60">
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </div>
        </div>
      </div>

      {/* Fixtures List */}
      {expanded && (
        <div className="p-4 pt-1 border-t border-white/10 bg-[#0A0A0C]/40 divide-y divide-white/10">
          {group.fixtures.map((fix) => (
            <div
              key={fix.id}
              className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono first:pt-2 last:pb-1"
            >
              <div className="min-w-0 space-y-0.5">
                <p className="text-white font-bold">
                  {fix.home} <span className="text-white/60 font-normal">vs</span> {fix.away}
                </p>
                <div className="flex items-center gap-2 text-xs text-white/60">
                  <span className="text-[#DFFF00]">{formatWib(fix.utc_date)}</span>
                  {fix.round && <span>· Round {fix.round}</span>}
                  <span>· #{fix.id}</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded text-xs font-bold bg-[#1A1C22] text-white/80 border border-white/10">
                  {fix.status}
                </span>

                <button
                  onClick={() => handleCopyFixture(fix)}
                  title="Copy fixture JSON"
                  className="p-1 rounded text-white/60 hover:text-white hover:bg-white/10"
                >
                  {copiedFixtureId === fix.id ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
