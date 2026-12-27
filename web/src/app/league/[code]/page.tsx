import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Trophy, Calendar, BarChart3, ArrowRight } from 'lucide-react';
import { database, MatchRecord, StandingRecord } from '@/lib/database';
import { buildLeagueEditorialSummary, type LeagueEditorialSummary } from '@/lib/hub-editorial';
import { ALL_SEO_COMPETITIONS, resolveSeoClubByName, resolveSeoLeague } from '@/lib/seo-catalog';
import { SITE_URL } from '@/lib/site-config';

interface LeaguePageProps {
  params: Promise<{ code: string }>;
}

export function generateStaticParams() {
  return ALL_SEO_COMPETITIONS.map((comp) => ({ code: comp.code }));
}

function formatLeagueBadge(code: string): string {
  const LABELS: Record<string, string> = {
    WCQ_AFC: 'World Cup Qualifiers (AFC)',
    WCQ_CAF: 'World Cup Qualifiers (CAF)',
    WCQ_CONCACAF: 'World Cup Qualifiers (CONCACAF)',
    WCQ_CONMEBOL: 'World Cup Qualifiers (CONMEBOL)',
    WCQ_UEFA: 'World Cup Qualifiers (UEFA)',
  };
  return LABELS[code.toUpperCase()] || code.replace(/_/g, ' ');
}

export async function generateMetadata({ params }: LeaguePageProps): Promise<Metadata> {
  const { code } = await params;
  const league = resolveSeoLeague(code);
  if (!league) return { title: 'Competition Not Found' };

  const codeLabel = formatLeagueBadge(league.code);
  const title = `${league.name} (${codeLabel}) Highlights, Standings & Match Hub`;
  const description = `Official ${league.name} match highlights, live fixtures, standings, and recent form on Football Highlights & Clips.`;
  const canonical = `${SITE_URL}/league/${encodeURIComponent(league.code)}`;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { title, description, url: canonical, type: 'website' },
    robots: { index: false, follow: true },
  };
}

async function loadLeagueSnapshot(compCode: string): Promise<{
  matches: MatchRecord[];
  standings: StandingRecord[];
}> {
  try {
    const [mRes, sRes] = await Promise.all([
      database
        .from('matches')
        .select<MatchRecord[]>('id,competition_id,competition_name,utc_date,status,home_team_name,away_team_name,home_score,away_score,highlight_video_id')
        .ilike('competition_id', compCode)
        .order('utc_date', { ascending: false })
        .limit(12),
      database
        .from('standings')
        .select<StandingRecord[]>('id,competition_code,position,team_id,team_name,played_games,points,goal_difference')
        .ilike('competition_code', compCode)
        .eq('season', 2026)
        .order('position', { ascending: true })
        .limit(10),
    ]);
    return { matches: mRes.data || [], standings: sRes.data || [] };
  } catch {
    return { matches: [], standings: [] };
  }
}

export default async function LeagueSeoPage({ params }: LeaguePageProps) {
  const { code } = await params;
  const league = resolveSeoLeague(code);
  if (!league) notFound();

  const { matches, standings } = await loadLeagueSnapshot(league.code);
  const editorial = buildLeagueEditorialSummary(league, matches, standings);
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'SportsOrganization',
    name: league.name,
    sport: 'Football',
    url: `${SITE_URL}/league/${league.code}`,
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />

      <header className="rounded-2xl bg-[#121316] border border-white/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#DFFF00]/10 border border-[#DFFF00]/30 text-xs font-tech font-bold text-[#DFFF00] uppercase">
            <Trophy className="w-3.5 h-3.5" /> {league.category}
          </span>
          <h1 className="font-scoreboard text-3xl sm:text-4xl text-white uppercase tracking-wide">
            {league.name}
          </h1>
          <p className="text-sm font-tech text-white/65 max-w-2xl">
            Official club and league highlights, fixtures, standings, and recent match results for {league.name} ({formatLeagueBadge(league.code)}).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/fixtures" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-tech font-bold text-white">
            <Calendar className="w-3.5 h-3.5 text-[#DFFF00]" /> Fixtures
          </Link>
          <Link href="/standings" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DFFF00] text-[#0A0A0C] text-xs font-tech font-extrabold">
            <BarChart3 className="w-3.5 h-3.5" /> Full Standings
          </Link>
        </div>
      </header>

      <LeagueOverviewSection editorial={editorial} />

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <LeagueRecentMatchesCard matches={matches} />

        <LeagueStandingsCard standings={standings} />
      </section>
    </div>
  );
}

function LeagueStandingsCard({ standings }: { standings: StandingRecord[] }) {
  return (
    <div className="lg:col-span-5 rounded-2xl bg-[#121316] border border-white/10 p-5 space-y-3">
      <h2 className="font-scoreboard text-lg text-white uppercase tracking-wider">Top Table Contenders</h2>
      {standings.length === 0 ? (
        <p className="text-xs font-tech text-white/50">
          Table snapshot available on the Standings hub.
        </p>
      ) : (
        <ul className="space-y-2 text-xs font-tech">
          {standings.map((row) => {
            const matched = resolveSeoClubByName(row.team_name);
            const href = matched ? `/club/${matched.slug}` : `/?q=${encodeURIComponent(row.team_name)}`;
            return (
              <li key={row.id} className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#0A0A0C] border border-white/5">
                <Link href={href} className="text-white hover:text-[#DFFF00] font-bold truncate">
                  #{row.position} {row.team_name}
                </Link>
                <span className="text-[#DFFF00] font-mono font-bold">{row.points} pts</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function LeagueRecentMatchesCard({ matches }: { matches: MatchRecord[] }) {
  return (
    <div className="lg:col-span-7 rounded-2xl bg-[#121316] border border-white/10 p-5 space-y-3">
      <h2 className="font-scoreboard text-lg text-white uppercase tracking-wider">Recent Matches &amp; Highlights</h2>
      {matches.length === 0 ? (
        <p className="text-xs font-tech text-white/50">
          Live match feed synchronizes continuously. Visit Fixtures or Highlights for the latest matchday slate.
        </p>
      ) : (
        <ul className="divide-y divide-white/5">
          {matches.map((m) => (
            <li key={m.id} className="py-2.5 flex items-center justify-between gap-3 text-xs font-tech">
              <Link href={`/match/${m.id}`} className="text-white hover:text-[#DFFF00] font-semibold truncate">
                {m.home_team_name || m.home_team} {m.home_score ?? '-'} : {m.away_score ?? '-'} {m.away_team_name || m.away_team}
              </Link>
              <Link href={`/match/${m.id}`} className="inline-flex items-center gap-1 text-[#38BDF8] shrink-0 font-bold">
                Centre <ArrowRight className="w-3 h-3" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function LeagueOverviewSection({ editorial }: { editorial: LeagueEditorialSummary }) {
  return (
    <section className="rounded-2xl bg-[#121316] border border-white/10 p-5 sm:p-6 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <h2 className="font-scoreboard text-lg text-white uppercase tracking-wider">
          Competition Overview &amp; Season Form
        </h2>
        {editorial.finishedCount > 0 && (
          <span className="text-xs font-tech font-bold text-[#DFFF00] bg-[#DFFF00]/10 border border-[#DFFF00]/30 px-2.5 py-1 rounded-full">
            {editorial.avgGoalsPerMatch} Goals / Match
          </span>
        )}
      </div>
      <div className="space-y-3 text-sm text-white/80 leading-relaxed">
        {editorial.paragraphs.map((paragraph, idx) => (
          <p key={idx}>{paragraph}</p>
        ))}
      </div>
    </section>
  );
}
