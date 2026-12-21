import React from 'react';
import { Shield, Sparkles, Trophy, User, CheckCircle, Database } from 'lucide-react';
import Link from 'next/link';

export const metadata = {
  title: 'About - Football Highlights & Clips',
  description: 'About Football Highlights & Clips (FC), an independent fan-built football website for match reports, live scores, fixtures, and official highlights.',
  alternates: {
    canonical: '/about',
  },
};

export default function AboutPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 text-zinc-300 space-y-10">
      <header className="border-b border-[#334155]/60 pb-6 space-y-2">
        <span className="inline-block px-2.5 py-1 rounded-full text-xs font-semibold bg-[#1E3A8A]/50 text-[#4FC3F7] border border-[#7098F8]/40">
          Independent Fan Project
        </span>
        <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
          About Football Highlights &amp; Clips
        </h1>
        <p className="text-xs sm:text-sm text-[#94A3B8]">
          Built by a football fan to make following matches, scores, and highlights simple.
        </p>
      </header>

      <section className="space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-[#334155]/40 text-white">
          <User className="w-5 h-5 text-[#7098F8]" />
          <h2 className="text-xl font-bold">Who Runs This Site</h2>
        </div>
        <p className="text-sm leading-relaxed">
          <strong className="text-white">Football Highlights &amp; Clips</strong> (also known as{' '}
          <strong className="text-white">FC</strong>, at{' '}
          <a href="https://dirzaaulia.com" className="text-[#7098F8] underline underline-offset-2 hover:text-white">
            dirzaaulia.com
          </a>
          ) is an independent football website and Android app built by{' '}
          <strong className="text-white">Dirza Aulia</strong>, a software developer and football supporter based in Indonesia.
        </p>
        <p className="text-sm leading-relaxed">
          We are not a big media corporation or a scouting agency. This site exists because following football across timezones should be easy—clean fixtures, up-to-date tables, official YouTube highlights, and straightforward match recaps without clutter or clickbait.
        </p>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-[#334155]/40 text-white">
          <Trophy className="w-5 h-5 text-[#4FC3F7]" />
          <h2 className="text-xl font-bold">What You Will Find Here</h2>
        </div>
        <p className="text-sm leading-relaxed">
          Coverage focuses on popular leagues and cups including the Premier League, La Liga, Serie A, Bundesliga, Ligue 1, UEFA Champions League, Europa League, Conference League, domestic cups, and selected international matches. Whenever a video is blocked in your country, we try to offer another official upload that plays in your region.
        </p>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-[#334155]/40 text-white">
          <Shield className="w-5 h-5 text-emerald-400" />
          <h2 className="text-xl font-bold">Data &amp; Video Sources</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs leading-relaxed">
          <div className="p-4 rounded-2xl bg-[#181C20] border border-[#334155] space-y-2">
            <h3 className="font-bold text-white text-sm flex items-center gap-1.5">
              <CheckCircle className="w-4 h-4 text-emerald-400" />
              <span>Official YouTube Embeds</span>
            </h3>
            <p className="text-[#94A3B8]">
              We do not host or upload video files. Every highlight video is embedded via the official YouTube IFrame Player API from public club, league, and broadcaster channels.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#181C20] border border-[#334155] space-y-2">
            <h3 className="font-bold text-white text-sm flex items-center gap-1.5">
              <Database className="w-4 h-4 text-[#4FC3F7]" />
              <span>Public ESPN Match Data</span>
            </h3>
            <p className="text-[#94A3B8]">
              Scores, schedules, tables, goalscorers, and match stats come from public ESPN soccer data feeds.
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-[#334155]/40 text-white">
          <Sparkles className="w-5 h-5 text-[#7098F8]" />
          <h2 className="text-xl font-bold">Honest Match Reports</h2>
        </div>
        <p className="text-sm leading-relaxed">
          Our match reports are written for everyday football supporters—plain language, clear scorelines, real moments, and zero fake coaching jargon. Automated drafting helps us cover busy matchdays consistently, grounded strictly in verified match events and stats. Read more on our{' '}
          <Link href="/editorial-standards" className="text-[#7098F8] underline underline-offset-2 hover:text-white">
            How We Write
          </Link>{' '}
          page.
        </p>
      </section>

      <section className="space-y-3 border-t border-[#334155]/60 pt-6 text-xs text-[#94A3B8]">
        <h3 className="font-bold text-white uppercase tracking-wider text-xs">
          How the Site Is Funded
        </h3>
        <p className="leading-relaxed">
          Football Highlights &amp; Clips stays free through Google AdSense on web and Google AdMob on Android, with an optional FC Pro membership to hide ads and support server costs.
        </p>
        <div className="pt-2 flex flex-wrap items-center gap-4 text-xs font-semibold">
          <Link href="/contact" className="text-[#7098F8] hover:underline">
            Contact Us &rarr;
          </Link>
          <Link href="/author/dirza-aulia" className="hover:text-white transition-colors">
            About the Founder
          </Link>
          <Link href="/privacy" className="hover:text-white transition-colors">
            Privacy Policy
          </Link>
          <Link href="/terms" className="hover:text-white transition-colors">
            Terms of Service
          </Link>
        </div>
      </section>
    </div>
  );
}
