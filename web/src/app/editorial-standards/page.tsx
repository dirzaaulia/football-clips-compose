import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldCheck, FileCheck, Video, HelpCircle, ArrowRight } from 'lucide-react';

export const metadata: Metadata = {
  title: 'How We Write & Source Match Data - Football Highlights & Clips',
  description:
    'Honest explanation of how Football Highlights & Clips gathers match scores, prepares fan-style match reports, and embeds official YouTube highlights.',
  alternates: {
    canonical: '/editorial-standards',
  },
};

export default function EditorialStandardsPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 text-zinc-300 space-y-10">
      <header className="border-b border-[#334155]/60 pb-6 space-y-2">
        <span className="inline-block px-2.5 py-1 rounded-full text-xs font-semibold bg-[#1E3A8A]/50 text-[#4FC3F7] border border-[#7098F8]/40">
          Trust &amp; Transparency
        </span>
        <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
          How We Write &amp; Source Match Data
        </h1>
        <p className="text-xs sm:text-sm text-[#94A3B8]">
          Plain transparency on how an independent fan-run football website works.
        </p>
      </header>

      <section className="bg-[#181C20] border border-[#334155] rounded-3xl p-6 sm:p-8 space-y-4 shadow-xl">
        <div className="flex items-center gap-3 text-[#7098F8]">
          <FileCheck className="w-6 h-6 text-[#4FC3F7]" />
          <h2 className="text-lg font-bold text-white">1. Match Scores, Goals &amp; Stats</h2>
        </div>
        <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
          Fixtures, final scores, goalscorers, minutes, cards, shots, and possession figures shown on Football Highlights &amp; Clips are pulled automatically from public ESPN soccer data feeds. We do not claim licensed access to private commercial data providers.
        </p>
        <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
          Our updater includes sanity checks so completed match scores are not accidentally overwritten by stale or incomplete responses.
        </p>
      </section>

      <section className="bg-[#181C20] border border-[#334155] rounded-3xl p-6 sm:p-8 space-y-4 shadow-xl">
        <div className="flex items-center gap-3 text-[#7098F8]">
          <ShieldCheck className="w-6 h-6 text-emerald-400" />
          <h2 className="text-lg font-bold text-white">2. Fan-Style Match Reports &amp; Automated Drafting</h2>
        </div>
        <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
          Football Highlights &amp; Clips is an independent project run by a football fan—not a newsroom or coaching agency. Our match reports are written in plain, everyday English to give supporters a quick, honest recap of how a match played out.
        </p>
        <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
          We use automated drafting assistance strictly grounded in verified ESPN match facts (real goalscorers, minutes, cards, shots, and possession). If a fixture does not have verified match events yet, our system skips generating a report rather than guessing. Every report also passes automated checks for minimum depth, factual completeness, and plain tone before going live.
        </p>
      </section>

      <section className="bg-[#181C20] border border-[#334155] rounded-3xl p-6 sm:p-8 space-y-4 shadow-xl">
        <div className="flex items-center gap-3 text-[#7098F8]">
          <Video className="w-6 h-6 text-[#7098F8]" />
          <h2 className="text-lg font-bold text-white">3. Official YouTube Highlight Embeds</h2>
        </div>
        <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
          We never host, copy, or re-upload video files. All highlight clips are embedded through the official YouTube IFrame Player API from public official club, league, and rights-holder channels. Views, playback controls, and ad revenue remain with the original uploaders on YouTube.
        </p>
      </section>

      <section className="bg-[#181C20] border border-[#334155] rounded-3xl p-6 sm:p-8 space-y-4 shadow-xl">
        <div className="flex items-center gap-3 text-[#7098F8]">
          <ShieldCheck className="w-6 h-6 text-[#38BDF8]" />
          <h2 className="text-lg font-bold text-white">4. Ads &amp; Disclosures</h2>
        </div>
        <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
          To cover hosting costs, the site uses Google AdSense on web and Google AdMob on Android, with an optional FC Pro membership to remove ads. Any optional merchandise affiliate links are disclosed clearly and do not affect which matches or highlights we feature.
        </p>
      </section>

      <section className="bg-[#181C20] border border-[#334155] rounded-3xl p-6 sm:p-8 space-y-4 shadow-xl">
        <div className="flex items-center gap-3 text-[#7098F8]">
          <HelpCircle className="w-6 h-6 text-amber-400" />
          <h2 className="text-lg font-bold text-white">5. Corrections &amp; Takedown Requests</h2>
        </div>
        <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
          Spotted a wrong score, outdated detail, or broken highlight link? Let us know and we will review and update it promptly.
        </p>
        <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[#334155]/60">
          <div>
            <span className="text-xs text-white font-bold block">Contact &amp; Corrections</span>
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
    </div>
  );
}
