import React from 'react';
import Link from 'next/link';

export function StandingsEditorialGuide() {
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-12 pt-4">
      <div className="rounded-3xl bg-[#121316] border border-white/10 p-6 sm:p-8 space-y-4">
        <h2 className="font-scoreboard text-xl sm:text-2xl text-white uppercase tracking-wider">
          How to Interpret European League Tables, Qualification Cutoffs &amp; Form Trends
        </h2>
        <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
          Modern European domestic and continental tables tell a deeper story than raw points totals alone. Across the English Premier League, Spanish LaLiga, Italian Serie A, German Bundesliga, and French Ligue 1, qualification thresholds for the expanded 36-team UEFA Champions League League Phase hinge heavily on goal difference, head-to-head tiebreakers, and five-match rolling form stability.
        </p>
        <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
          In the UEFA Champions League 36-team Swiss format, finishing inside the Top 8 guarantees direct progression to the Round of 16 while avoiding two high-intensity February Knockout Play-Off legs. Clubs ranked 9th through 24th contest seeded two-legged playoffs, making goal difference across Matchdays 5 to 8 a decisive strategic priority for managers balancing domestic title challenges with European rotation.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 text-xs text-[#A1A1AA]">
          <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1.5">
            <h3 className="font-bold text-[#DFFF00] uppercase font-tech">Goal Difference &amp; Underlying xG</h3>
            <p className="leading-relaxed">
              Sustained positive goal difference correlates more reliably with second-half title surges than narrow one-goal winning streaks, reflecting superior chance creation and rest-defense discipline.
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1.5">
            <h3 className="font-bold text-[#DFFF00] uppercase font-tech">Tiebreaker Regulations</h3>
            <p className="leading-relaxed">
              While the Premier League and Bundesliga prioritize overall goal difference first, LaLiga and Serie A apply head-to-head points and head-to-head goal difference between level clubs once both fixtures conclude.
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1.5">
            <h3 className="font-bold text-[#DFFF00] uppercase font-tech">Deep Tactical Context</h3>
            <p className="leading-relaxed">
              Pair live standings with our <Link href="/articles" className="text-[#DFFF00] underline underline-offset-2 hover:text-white">40+ Tactical Dossiers</Link> and <Link href="/tools" className="text-[#DFFF00] underline underline-offset-2 hover:text-white">H2H Tactical Comparator</Link> to evaluate whether a club&apos;s league position matches its spatial dominance.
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
          Fixture Congestion, Rotation Windows &amp; Matchday Scheduling Intelligence
        </h2>
        <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
          Elite European football calendars now demand upwards of 55 to 65 competitive fixtures per season across domestic leagues, UEFA club tournaments, domestic knockout cups, and FIFA international windows. Tracking exact kickoff intervals—particularly 72-hour turnarounds between Wednesday Champions League away nights and Saturday lunchtime domestic fixtures—provides critical insight into tactical pressing intensity and starting XI rotation.
        </p>
        <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
          All match kickoffs displayed on Football Highlights &amp; Clips automatically calibrate to your local browser timezone while syncing live scoreboards, full-time status transitions, and official verified highlight availability across Europe&apos;s Big Five leagues, Eredivisie, Liga Portugal, CONMEBOL qualifiers, and UEFA Nations League.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 text-xs text-[#A1A1AA]">
          <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1.5">
            <h3 className="font-bold text-[#DFFF00] uppercase font-tech">72-Hour Recovery Threshold</h3>
            <p className="leading-relaxed">
              Teams playing with fewer than 72 hours of recovery consistently lower their average defensive line height by 3 to 5 meters and rely more heavily on five-substitution finisher waves after minute 60.
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1.5">
            <h3 className="font-bold text-[#DFFF00] uppercase font-tech">Spoiler-Free Mode</h3>
            <p className="leading-relaxed">
              Supporters catching up across timezones can toggle Spoiler-Free Mode in the navigation bar to conceal full-time scorelines while browsing recent match schedules and tactical recaps.
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 space-y-1.5">
            <h3 className="font-bold text-[#DFFF00] uppercase font-tech">Related Research</h3>
            <p className="leading-relaxed">
              Explore our in-depth <Link href="/articles" className="text-[#DFFF00] underline underline-offset-2 hover:text-white">Tactical Analysis Hub</Link> or check live <Link href="/standings" className="text-[#DFFF00] underline underline-offset-2 hover:text-white">League Standings</Link> for full seasonal context.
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
          Methodology Behind Our Tactical H2H Comparator &amp; Spatial Metrics
        </h2>
        <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
          The Football Highlights &amp; Clips Comparator allows analysts, coaches, and supporters to benchmark European clubs side by side across attacking efficiency, defensive resilience, points-per-game trajectory, and five-match momentum. Rather than relying on surface-level league rank alone, comparing goal-scoring velocity against goals-conceded stability exposes stylistic mismatches ahead of weekend derbies and European knockout ties.
        </p>
        <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
          When evaluating a high-pressing possession side against a compact 5-3-2 transition club, pay close attention to clean-sheet ratio, away-fixture points retention, and goal-difference margin per 90 minutes. Pair these quantitative benchmarks with our long-form tactical dossiers on <Link href="/articles/zone-14-danger-corridor-penetration-science" className="text-[#DFFF00] underline underline-offset-2 hover:text-white">Zone 14 penetration</Link>, <Link href="/articles/xg-vs-xpts-decoupling-luck-from-sustainable-form" className="text-[#DFFF00] underline underline-offset-2 hover:text-white">xG vs. xPts sustainability</Link>, and <Link href="/articles/rest-defense-3-2-vs-2-3-transition-prevention" className="text-[#DFFF00] underline underline-offset-2 hover:text-white">3-2 vs. 2-3 rest-defense architecture</Link>.
        </p>
      </div>
    </section>
  );
}
