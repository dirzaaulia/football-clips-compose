import React from 'react';
import Link from 'next/link';

export function StandingsEditorialGuide() {
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-12 pt-4">
      <div className="rounded-3xl bg-[#121316] border border-white/10 p-6 sm:p-8 space-y-4">
        <h2 className="font-scoreboard text-xl sm:text-2xl text-white uppercase tracking-wider">
          How European League Tables &amp; Qualification Spots Work
        </h2>
        <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
          Across the Premier League, LaLiga, Serie A, Bundesliga, and Ligue 1, league tables decide more than the title race. Points, goal difference, head-to-head tiebreakers, and recent form all determine who reaches the Champions League, Europa League, and Conference League—or battles to stay up.
        </p>
        <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
          In the Champions League league phase, finishing inside the top eight sends a club straight to the Round of 16. Teams placed 9th through 24th play a two-legged knockout playoff round, which makes every goal in the final matchweeks matter.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 text-xs text-[#A1A1AA]">
          <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1.5">
            <h3 className="font-bold text-[#DFFF00] uppercase font-tech">Goal Difference</h3>
            <p className="leading-relaxed">
              A strong positive goal difference often reflects steady scoring and solid defending over the season, and serves as the primary tiebreaker in England and Germany.
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1.5">
            <h3 className="font-bold text-[#DFFF00] uppercase font-tech">Head-to-Head Rules</h3>
            <p className="leading-relaxed">
              LaLiga and Serie A look at results between level clubs once both league meetings are complete before falling back to overall goal difference.
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1.5">
            <h3 className="font-bold text-[#DFFF00] uppercase font-tech">More Context</h3>
            <p className="leading-relaxed">
              Pair live standings with our latest <Link href="/articles" className="text-[#DFFF00] underline underline-offset-2 hover:text-white">Match Reports</Link> and <Link href="/fixtures" className="text-[#DFFF00] underline underline-offset-2 hover:text-white">Fixtures</Link> to follow the season week by week.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function FixturesEditorialGuide() {
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-12 pt-4">
      <div className="rounded-3xl bg-[#121316] border border-white/10 p-6 sm:p-8 space-y-4">
        <h2 className="font-scoreboard text-xl sm:text-2xl text-white uppercase tracking-wider">
          Fixtures, Local Kickoff Times &amp; Busy Schedules
        </h2>
        <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
          Top clubs regularly juggle domestic leagues, European tournaments, domestic cups, and international breaks in the same season. Checking kickoff intervals helps supporters understand when managers rotate squads or manage player fatigue across midweek and weekend fixtures.
        </p>
        <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
          All kickoff times displayed on Football Highlights &amp; Clips automatically adjust to your local browser timezone alongside updated scores and official highlight links across major domestic and international competitions.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 text-xs text-[#A1A1AA]">
          <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1.5">
            <h3 className="font-bold text-[#DFFF00] uppercase font-tech">Quick Turnarounds</h3>
            <p className="leading-relaxed">
              Short gaps between Wednesday European trips and weekend league matches often lead to rotated lineups and second-half substitutions to keep legs fresh.
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1.5">
            <h3 className="font-bold text-[#DFFF00] uppercase font-tech">Spoiler-Free Mode</h3>
            <p className="leading-relaxed">
              Catching up across timezones? Toggle Spoiler-Free Mode in the navigation bar to hide final scores while browsing recent schedules and highlights.
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1.5">
            <h3 className="font-bold text-[#DFFF00] uppercase font-tech">Related Pages</h3>
            <p className="leading-relaxed">
              Read our latest <Link href="/articles" className="text-[#DFFF00] underline underline-offset-2 hover:text-white">Match Reports</Link> or check live <Link href="/standings" className="text-[#DFFF00] underline underline-offset-2 hover:text-white">League Standings</Link> for full context.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function ToolsEditorialGuide() {
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-12 pt-4">
      <div className="rounded-3xl bg-[#121316] border border-white/10 p-6 sm:p-8 space-y-4">
        <h2 className="font-scoreboard text-xl sm:text-2xl text-white uppercase tracking-wider">
          How to Use Club &amp; Head-to-Head Comparisons
        </h2>
        <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
          Compare two clubs side by side across goals scored, goals conceded, points per match, clean sheets, and recent five-game form ahead of upcoming fixtures. Looking past league position alone makes it easier to spot teams climbing in confidence or hitting a difficult patch.
        </p>
        <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
          Combine these comparisons with our latest <Link href="/articles" className="text-[#DFFF00] underline underline-offset-2 hover:text-white">Match Reports</Link> and <Link href="/fixtures" className="text-[#DFFF00] underline underline-offset-2 hover:text-white">Fixtures</Link> for a simple overview of how each side enters the weekend.
        </p>
      </div>
    </section>
  );
}
