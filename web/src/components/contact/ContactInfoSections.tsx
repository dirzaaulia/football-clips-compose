import React from 'react';
import { ShieldCheck } from 'lucide-react';

export function CorrectionsPolicyNotice() {
  return (
    <section className="p-6 rounded-2xl bg-[#101418] border border-[#334155]/60 text-xs sm:text-sm text-[#94A3B8] space-y-4">
      <div className="space-y-2">
        <h2 className="font-bold text-white text-sm flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-[#7098F8]" />
          <span>Corrections &amp; Copyright Notices</span>
        </h2>
        <p className="leading-relaxed">
          If you spot an incorrect final score, wrong goalscorer, outdated detail, or broken highlight link, share the page URL and match date so we can check against public match records and fix it quickly.
        </p>
      </div>
      <div className="space-y-2 pt-3 border-t border-[#334155]/50">
        <h3 className="font-bold text-white text-sm">DMCA &amp; Broadcasters</h3>
        <p className="leading-relaxed">
          Football Highlights &amp; Clips embeds public highlight videos via the official YouTube IFrame Player API and does not host video files. Rights holders may also email{' '}
          <a href="mailto:hello@dirzaaulia.com" className="text-[#7098F8] hover:underline">hello@dirzaaulia.com</a>{' '}
          with the page URL and video ID for prompt review within 24 to 48 hours.
        </p>
      </div>
    </section>
  );
}

const CONTACT_FAQS = [
  {
    q: 'How do I report an incorrect score, goalscorer, or match recap?',
    a: 'Send the exact page URL, teams, and match date through the form above or email hello@dirzaaulia.com. We cross-check against public match records and fix verified errors within 24 to 48 hours.',
  },
  {
    q: 'Why is a highlight video unavailable in my country?',
    a: 'Clubs, leagues, and broadcasters apply regional viewing restrictions directly on YouTube. When a primary video is blocked in your country, our site looks for an alternative official upload open in your region. If no authorized upload plays where you live, we hide the player rather than showing a dead embed.',
  },
  {
    q: 'Can rights holders request removal of an embedded video?',
    a: 'Yes. Football Highlights & Clips embeds official YouTube videos and does not host files. Send the page URL and YouTube video ID via email with your rights-holder details, and we will review and disable the embed within 24 to 48 hours.',
  },
  {
    q: 'How do I manage or cancel an FC Pro membership?',
    a: 'Android subscriptions are managed directly inside Google Play under Payments & Subscriptions. Web subscriptions can be managed or cancelled through the billing portal link in your receipt email or by emailing hello@dirzaaulia.com.',
  },
];

export function ContactFaqSection() {
  return (
    <section className="space-y-4">
      <h2 className="text-lg font-bold text-white">Frequently Asked Questions</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm">
        {CONTACT_FAQS.map((item) => (
          <div key={item.q} className="p-5 rounded-2xl bg-[#181C20] border border-[#334155] space-y-2">
            <h3 className="font-bold text-white">{item.q}</h3>
            <p className="text-[#94A3B8] leading-relaxed">{item.a}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
