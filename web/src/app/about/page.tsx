import React from 'react';
import { Shield, Sparkles, Trophy, User, CheckCircle, Database, Globe, HelpCircle } from 'lucide-react';
import Link from 'next/link';

export const metadata = {
  title: 'About - Football Highlights & Clips',
  description:
    'About Football Highlights & Clips (FC), an independent football website built for neutral match recaps, live scores, fixtures, and official highlights.',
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
          Built by a football fan to make following matches, scores, neutral recaps, and official highlights simple.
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
          ) is an independent football website and Android app built and maintained by{' '}
          <strong className="text-white">Dirza Aulia</strong>, a software developer and lifelong football supporter based in Indonesia.
        </p>
        <p className="text-sm leading-relaxed">
          There is no corporate newsroom, betting partnership, or scouting agency behind this site. It started from a simple frustration: keeping up with European and international football across timezones often meant bouncing between cluttered ad-heavy score apps, broken video links, and clickbait rumor blogs. Football Highlights &amp; Clips puts fixtures in your local time, clean league tables, official YouTube highlights, and straightforward neutral post-match recaps in one calm place.
        </p>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-[#334155]/40 text-white">
          <Trophy className="w-5 h-5 text-[#4FC3F7]" />
          <h2 className="text-xl font-bold">What We Cover</h2>
        </div>
        <p className="text-sm leading-relaxed">
          Our coverage focuses on the competitions supporters follow week in and week out: the Premier League, La Liga, Serie A, Bundesliga, Ligue 1, Eredivisie, Liga Portugal, Belgian Pro League, UEFA Champions League, Europa League, Conference League, major domestic cups (FA Cup, EFL Cup, Copa del Rey, DFB-Pokal, Coppa Italia), and selected international tournaments and qualifiers.
        </p>
        <p className="text-sm leading-relaxed">
          Broadcast rights vary wildly by country. Whenever an official highlight video is geo-blocked in your region, our system checks additional official club, league, and rights-holder uploads so you are shown a video that can actually play where you live—preferring embedded playback first, and linking directly to YouTube when a broadcaster disables embedding.
        </p>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-[#334155]/40 text-white">
          <Shield className="w-5 h-5 text-emerald-400" />
          <h2 className="text-xl font-bold">Data &amp; Video Sources</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm leading-relaxed">
          <div className="p-4 rounded-2xl bg-[#181C20] border border-[#334155] space-y-2">
            <h3 className="font-bold text-white text-sm flex items-center gap-1.5">
              <CheckCircle className="w-4 h-4 text-emerald-400" />
              <span>Official YouTube Embeds</span>
            </h3>
            <p className="text-[#94A3B8]">
              We do not host, copy, or re-upload video files. Every highlight video is embedded through the official YouTube IFrame Player API from public club, league, and broadcaster channels. Views and video rights remain with the original uploaders.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#181C20] border border-[#334155] space-y-2">
            <h3 className="font-bold text-white text-sm flex items-center gap-1.5">
              <Database className="w-4 h-4 text-[#4FC3F7]" />
              <span>Public ESPN Match Records</span>
            </h3>
            <p className="text-[#94A3B8]">
              Fixtures, live scores, tables, goalscorers, cards, substitutions, live play commentary, and team statistics come from public ESPN soccer data feeds. We do not claim private or licensed access to paid commercial feeds.
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-[#334155]/40 text-white">
          <Sparkles className="w-5 h-5 text-[#7098F8]" />
          <h2 className="text-xl font-bold">Neutral Match Recaps</h2>
        </div>
        <p className="text-sm leading-relaxed">
          Every match recap on Football Highlights &amp; Clips is written from a neutral third-person perspective—no favoritism toward one club, no fake coaching jargon, and no made-up storylines. Automated drafting helps cover busy matchdays consistently using verified ESPN match events, commentary, substitutions, and form data, followed by automated checks and ongoing review. Read the full process on our{' '}
          <Link href="/editorial-standards" className="text-[#7098F8] underline underline-offset-2 hover:text-white">
            How We Write
          </Link>{' '}
          page.
        </p>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-[#334155]/40 text-white">
          <Globe className="w-5 h-5 text-sky-400" />
          <h2 className="text-xl font-bold">Available on Web &amp; Android</h2>
        </div>
        <p className="text-sm leading-relaxed">
          You can read match recaps, check schedules, and browse official highlights right here in your browser or through the companion Android app on Google Play. Settings, favorite clubs, and optional FC Pro ad-free status can sync across devices if you choose to sign in with Google.
        </p>
      </section>

      <section className="space-y-3 border-t border-[#334155]/60 pt-6 text-xs sm:text-sm text-[#94A3B8]">
        <h3 className="font-bold text-white uppercase tracking-wider text-xs flex items-center gap-1.5">
          <HelpCircle className="w-4 h-4 text-[#DFFF00]" />
          <span>How the Site Is Funded</span>
        </h3>
        <p className="leading-relaxed">
          Football Highlights &amp; Clips remains free to use thanks to Google AdSense on web and Google AdMob on Android, plus an optional FC Pro membership to hide ads and help pay for hosting and maintenance. Optional merchandise search links via Amazon Associates and the Shopee Affiliate Program are clearly labeled and never change which matches or highlights we display.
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
          <Link href="/dmca" className="hover:text-white transition-colors">
            DMCA &amp; Copyright
          </Link>
        </div>
      </section>
    </div>
  );
}
