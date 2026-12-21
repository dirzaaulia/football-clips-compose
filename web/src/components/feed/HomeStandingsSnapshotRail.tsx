import React from 'react';
import Link from 'next/link';
import { Trophy, BookOpen, Calendar, ChevronRight } from 'lucide-react';
import { StandingRecord } from '@/lib/database';
import GlassLogoBadge from '@/components/common/GlassLogoBadge';

interface HomeStandingsSnapshotRailProps {
  standings: StandingRecord[];
  competitionLabel?: string;
}

function StandingsSnapshotRow({ row, idx }: { row: StandingRecord; idx: number }) {
  return (
    <tr
      className={`${
        idx === 0 ? 'bg-[#1A1C22]/70' : ''
      } hover:bg-[#1A1C22] transition-colors`}
    >
      <td className="py-2.5 pl-2 font-tech font-bold text-[#DFFF00]">{row.position}</td>
      <td className="py-2.5 font-bold text-white flex items-center gap-2">
        <GlassLogoBadge src={row.crest_url} alt={row.team_name} size={18} />
        <span className="truncate">{row.team_name}</span>
      </td>
      <td className="py-2.5 text-center font-tech text-white/80">{row.played_games}</td>
      <td className="py-2.5 text-center font-tech text-white/50">
        {row.won}-{row.draw}-{row.lost}
      </td>
      <td className="py-2.5 text-center font-tech text-[#DFFF00]">
        {row.goal_difference > 0 ? `+${row.goal_difference}` : row.goal_difference}
      </td>
      <td className="py-2.5 text-right pr-2 font-tech font-bold text-white">{row.points}</td>
    </tr>
  );
}

function StandingsSnapshotCard({
  topFive,
  competitionLabel,
}: {
  topFive: StandingRecord[];
  competitionLabel: string;
}) {
  return (
    <div className="lg:col-span-7 flex flex-col justify-between bg-[#121316] rounded-2xl border border-white/10 p-5 shadow-xl">
      <div>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-4 h-4 text-[#DFFF00]" />
            <h3 className="font-scoreboard text-xl sm:text-2xl uppercase tracking-wider text-white">
              {competitionLabel}
            </h3>
          </div>
          <Link
            href="/standings"
            className="font-tech text-xs font-bold uppercase text-[#DFFF00] underline underline-offset-2 hover:text-white inline-flex items-center gap-1"
          >
            <span>Full Table</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-white/50 font-tech text-xs uppercase border-b border-white/10">
                <th className="py-2 pl-2">Pos</th>
                <th className="py-2">Club</th>
                <th className="py-2 text-center">P</th>
                <th className="py-2 text-center">W-D-L</th>
                <th className="py-2 text-center">GD</th>
                <th className="py-2 text-right pr-2">Pts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {topFive.map((row, idx) => (
                <StandingsSnapshotRow
                  key={row.team_id || row.team_name}
                  row={row}
                  idx={idx}
                />
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs text-white/50 font-tech uppercase">
        <span>Updated automatically after matchday</span>
        <span>Source: ESPN</span>
      </div>
    </div>
  );
}

function QuickExploreSidebar() {
  return (
    <div className="lg:col-span-5 flex flex-col justify-between gap-4">
      <Link
        href="/articles"
        className="flex-1 bg-[#121316] hover:bg-[#1A1C22] rounded-2xl border border-white/10 hover:border-[#DFFF00]/40 p-5 shadow-xl transition-all flex flex-col justify-between gap-3"
      >
        <div className="space-y-2">
          <span className="font-tech text-xs font-bold text-[#DFFF00] uppercase tracking-wider flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Match Reports</span>
          </span>
          <h4 className="font-scoreboard text-xl text-white uppercase tracking-wider">
            Straightforward Game Recaps
          </h4>
          <p className="text-xs text-white/65 leading-relaxed font-tech">
            Plain-English recaps built from verified goals, cards, shots, and possession figures—written for everyday football fans.
          </p>
        </div>
        <span className="font-tech text-xs font-bold text-[#DFFF00] inline-flex items-center gap-1">
          <span>Browse Match Reports</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </span>
      </Link>

      <Link
        href="/fixtures"
        className="flex-1 bg-[#121316] hover:bg-[#1A1C22] rounded-2xl border border-white/10 hover:border-[#DFFF00]/40 p-5 shadow-xl transition-all flex flex-col justify-between gap-3"
      >
        <div className="space-y-2">
          <span className="font-tech text-xs font-bold text-[#38BDF8] uppercase tracking-wider flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" />
            <span>Fixtures &amp; Results</span>
          </span>
          <h4 className="font-scoreboard text-xl text-white uppercase tracking-wider">
            Scores in Your Local Time
          </h4>
          <p className="text-xs text-white/65 leading-relaxed font-tech">
            Check upcoming kickoffs, finished scores, and official club or league highlight links across major competitions.
          </p>
        </div>
        <span className="font-tech text-xs font-bold text-[#38BDF8] inline-flex items-center gap-1">
          <span>View Fixtures</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </span>
      </Link>
    </div>
  );
}

export default function HomeStandingsSnapshotRail({
  standings,
  competitionLabel = 'League Standings',
}: HomeStandingsSnapshotRailProps) {
  const topFive = standings.slice(0, 5);
  if (topFive.length === 0) return null;

  return (
    <section className="pt-6 border-t border-white/10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <StandingsSnapshotCard topFive={topFive} competitionLabel={competitionLabel} />
        <QuickExploreSidebar />
      </div>
    </section>
  );
}
