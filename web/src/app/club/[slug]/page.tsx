import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Shield, Trophy, ArrowRight } from 'lucide-react';
import GlassLogoBadge from '@/components/common/GlassLogoBadge';
import { database, MatchRecord } from '@/lib/database';
import { buildClubEditorialSummary } from '@/lib/hub-editorial';
import { CURATED_SEO_CLUBS, resolveSeoClub, type SeoClubEntry } from '@/lib/seo-catalog';
import { SITE_URL } from '@/lib/site-config';

interface ClubPageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return CURATED_SEO_CLUBS.map((club) => ({ slug: club.slug }));
}

export async function generateMetadata({ params }: ClubPageProps): Promise<Metadata> {
  const { slug } = await params;
  const club = resolveSeoClub(slug);
  if (!club) return { title: 'Club Not Found' };

  const title = `${club.name} Highlights, Fixtures & Tactical Profile`;
  const description = `Watch verified official match highlights, check upcoming fixtures, and review season form for ${club.name} (${club.leagueName}).`;
  const canonical = `${SITE_URL}/club/${club.slug}`;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { title, description, url: canonical, type: 'website' },
    robots: { index: false, follow: true },
  };
}

async function loadClubMatches(clubName: string): Promise<MatchRecord[]> {
  try {
    const { data } = await database
      .from('matches')
      .select<MatchRecord[]>('id,competition_id,competition_name,utc_date,status,home_team_name,away_team_name,home_score,away_score')
      .or(`home_team_name.ilike.%${clubName}%,away_team_name.ilike.%${clubName}%`)
      .order('utc_date', { ascending: false })
      .limit(10);
    return data || [];
  } catch {
    return [];
  }
}

export default async function ClubSeoPage({ params }: ClubPageProps) {
  const { slug } = await params;
  const club = resolveSeoClub(slug);
  if (!club) notFound();

  const matches = await loadClubMatches(club.name);
  const editorial = buildClubEditorialSummary(club, matches);
  const schema = buildClubSchema(club);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <ClubHeader club={club} />
      <ClubEditorialSection editorial={editorial} />
      <ClubFixturesSection club={club} matches={matches} />
    </div>
  );
}

function buildClubSchema(club: SeoClubEntry) {
  return {
    '@context': 'https://schema.org',
    '@type': 'SportsTeam',
    name: club.name,
    sport: 'Football',
    memberOf: {
      '@type': 'SportsOrganization',
      name: club.leagueName,
      url: `${SITE_URL}/league/${club.leagueCode}`,
    },
    url: `${SITE_URL}/club/${club.slug}`,
  };
}

function ClubHeader({ club }: { club: SeoClubEntry }) {
  return (
    <header className="rounded-2xl bg-[#121316] border border-white/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-center gap-4">
        <GlassLogoBadge src={club.crest} alt={club.name} size={56} />
        <div>
          <span className="inline-flex items-center gap-1 text-xs font-tech font-bold text-[#DFFF00] uppercase">
            <Shield className="w-3.5 h-3.5" /> {club.leagueName}
          </span>
          <h1 className="font-scoreboard text-3xl text-white uppercase tracking-wide">{club.name}</h1>
        </div>
      </div>
      <Link
        href={`/league/${club.leagueCode}`}
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DFFF00] text-[#0A0A0C] text-xs font-tech font-extrabold self-start sm:self-auto"
      >
        <Trophy className="w-3.5 h-3.5" /> {club.leagueCode} Hub
      </Link>
    </header>
  );
}

function ClubEditorialSection({ editorial }: { editorial: ReturnType<typeof buildClubEditorialSummary> }) {
  return (
    <section className="rounded-2xl bg-[#121316] border border-white/10 p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <h2 className="font-scoreboard text-lg text-white uppercase tracking-wider">
          Season Form &amp; Club Profile
        </h2>
        {editorial.stats.finishedCount > 0 && (
          <span className="text-xs font-tech font-bold text-[#DFFF00] bg-[#DFFF00]/10 border border-[#DFFF00]/30 px-2.5 py-1 rounded-full">
            Form: {editorial.stats.formSequence}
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

function ClubFixturesSection({ club, matches }: { club: SeoClubEntry; matches: MatchRecord[] }) {
  return (
    <section className="rounded-2xl bg-[#121316] border border-white/10 p-5 space-y-3">
      <h2 className="font-scoreboard text-lg text-white uppercase tracking-wider">Recent &amp; Upcoming Fixtures</h2>
      {matches.length === 0 ? (
        <p className="text-xs font-tech text-white/55">
          Explore live fixtures and official highlights for {club.name} on the Highlights and Fixtures hubs.
        </p>
      ) : (
        <ul className="divide-y divide-white/5">
          {matches.map((m) => (
            <li key={m.id} className="py-2.5 flex items-center justify-between gap-3 text-xs font-tech">
              <Link href={`/match/${m.id}`} className="text-white hover:text-[#DFFF00] font-semibold truncate">
                {m.home_team_name || m.home_team} {m.home_score ?? '-'} : {m.away_score ?? '-'} {m.away_team_name || m.away_team}
              </Link>
              <Link href={`/match/${m.id}`} className="inline-flex items-center gap-1 text-[#38BDF8] font-bold shrink-0">
                Match Centre <ArrowRight className="w-3 h-3" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
