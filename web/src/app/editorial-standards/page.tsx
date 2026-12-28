import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldCheck, FileCheck, Video, HelpCircle, ArrowRight, Scale, RefreshCw } from 'lucide-react';

export const metadata: Metadata = {
  title: 'How We Write & Source Match Data - Football Highlights & Clips',
  description:
    'Honest explanation of how Football Highlights & Clips gathers match data, drafts match recaps, verifies facts, handles corrections, and embeds official YouTube highlights.',
  alternates: {
    canonical: '/editorial-standards',
  },
};

export default function EditorialStandardsPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 text-zinc-300 space-y-8">
      <header className="border-b border-[#334155]/60 pb-6 space-y-2">
        <span className="inline-block px-2.5 py-1 rounded-full text-xs font-semibold bg-[#1E3A8A]/50 text-[#4FC3F7] border border-[#7098F8]/40">
          Trust &amp; Transparency
        </span>
        <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
          How We Write &amp; Source Match Data
        </h1>
        <p className="text-xs sm:text-sm text-[#94A3B8]">
          Clear, plain transparency on how an independent fan-run football site gathers data, writes match recaps, and fixes mistakes.
        </p>
      </header>
      <EditorialDataAndToneSections />
      <EditorialVideoAndAdsSections />
      <EditorialCorrectionsSection />
    </div>
  );
}

function EditorialDataAndToneSections() {
  return (
    <>
      <section className="bg-[#181C20] border border-[#334155] rounded-3xl p-6 sm:p-8 space-y-4 shadow-xl">
        <div className="flex items-center gap-3 text-[#7098F8]">
          <FileCheck className="w-6 h-6 text-[#4FC3F7]" />
          <h2 className="text-lg font-bold text-white">1. Match Scores, Events &amp; Stats</h2>
        </div>
        <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
          Fixtures, final scores, goalscorers, minutes, assists, yellow and red cards, substitutions, live play commentary, recent form, and basic match statistics are collected from public ESPN soccer data feeds. We do not claim licensed access to private scouting databases or paid commercial statistics providers.
        </p>
        <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
          Before displaying numbers or passing them into match recaps, our pipeline normalizes decimal ratio fields into true percentages (for example, turning completed passes out of total attempts into accurate pass completion percentages rather than ambiguous decimal numbers), filters out disallowed goals, and protects completed final scores from being overwritten by stale feed glitches.
        </p>
      </section>
      <section className="bg-[#181C20] border border-[#334155] rounded-3xl p-6 sm:p-8 space-y-4 shadow-xl">
        <div className="flex items-center gap-3 text-[#7098F8]">
          <Scale className="w-6 h-6 text-amber-400" />
          <h2 className="text-lg font-bold text-white">2. Balanced Coverage</h2>
        </div>
        <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
          Football Highlights &amp; Clips never backs one club over another. Every match recap is written in balanced third-person English, referring to both teams by name and giving fair attention to both sides&apos; goals, saves, chances, and key players. Articles that drift into first-person partisan language (such as taking one team&apos;s point of view) are rejected automatically before publishing.
        </p>
      </section>
      <section className="bg-[#181C20] border border-[#334155] rounded-3xl p-6 sm:p-8 space-y-4 shadow-xl">
        <div className="flex items-center gap-3 text-[#7098F8]">
          <ShieldCheck className="w-6 h-6 text-emerald-400" />
          <h2 className="text-lg font-bold text-white">3. Automated Drafting Assistance &amp; Quality Checks</h2>
        </div>
        <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
          Because Football Highlights &amp; Clips is run by one independent developer rather than a newsroom, we use automated drafting assistance to produce timely, consistent match recaps across busy weekends. Every automated match recap carries a clear note directly beneath the headline disclosing this process.
        </p>
        <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
          Reports are built strictly from verified ESPN match events, commentary highlights (key saves, woodwork, counter-attacks, VAR or penalty moments, and substitute impacts), venue details, recent five-game form, and league table context. We never invent crowd moods, weather, quotes, injury details, or player motives. Automated checks reject drafts that omit the verified final score, fail to name an actual scorer, claim a false comeback, duplicate paragraphs, contain raw decimal ratios, or slip into biased pronouns. If a fixture lacks verified events, we skip publishing a report rather than guessing.
        </p>
      </section>
    </>
  );
}

function EditorialVideoAndAdsSections() {
  return (
    <>
      <section className="bg-[#181C20] border border-[#334155] rounded-3xl p-6 sm:p-8 space-y-4 shadow-xl">
        <div className="flex items-center gap-3 text-[#7098F8]">
          <Video className="w-6 h-6 text-[#7098F8]" />
          <h2 className="text-lg font-bold text-white">4. Official YouTube Highlight Embeds</h2>
        </div>
        <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
          We never host, copy, download, or re-upload video files. All match highlights are embedded using the official YouTube IFrame Player API from public official club, league, and rights-holder channels. Playback, copyright ownership, and video ad revenue remain entirely with the original uploaders on YouTube. We track regional availability across countries so visitors are shown a highlight that plays in their location whenever one exists.
        </p>
      </section>
      <section className="bg-[#181C20] border border-[#334155] rounded-3xl p-6 sm:p-8 space-y-4 shadow-xl">
        <div className="flex items-center gap-3 text-[#7098F8]">
          <RefreshCw className="w-6 h-6 text-[#38BDF8]" />
          <h2 className="text-lg font-bold text-white">5. Advertising &amp; Affiliate Disclosures</h2>
        </div>
        <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
          Hosting and maintenance are funded through Google AdSense on web and Google AdMob on Android, alongside an optional FC Pro membership to remove ads. Optional jersey and gear search links participate in the Amazon Associates Program and the Shopee Affiliate Program; these links are labeled clearly as affiliate links and do not influence which fixtures, recaps, or highlights appear on the site.
        </p>
      </section>
    </>
  );
}

function EditorialCorrectionsSection() {
  return (
    <section className="bg-[#181C20] border border-[#334155] rounded-3xl p-6 sm:p-8 space-y-4 shadow-xl">
      <div className="flex items-center gap-3 text-[#7098F8]">
        <HelpCircle className="w-6 h-6 text-amber-400" />
        <h2 className="text-lg font-bold text-white">6. Corrections &amp; Takedown Requests</h2>
      </div>
      <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
        Spotted a wrong score, typo, outdated detail, tone issue, or broken highlight link? Send us the page URL and match date and we will double-check against official match records and update or remove the content promptly—typically within 24 to 48 hours.
      </p>
      <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[#334155]/60">
        <div>
          <span className="text-xs text-white font-bold block">Direct Email</span>
          <a href="mailto:hello@dirzaaulia.com" className="text-xs text-[#7098F8] hover:underline font-mono">
            hello@dirzaaulia.com
          </a>
        </div>
        <Link
          href="/contact"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E3A8A] hover:bg-[#2563EB] text-white text-xs font-bold transition-all shadow-md"
        >
          <span>Send a Message</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </section>
  );
}
