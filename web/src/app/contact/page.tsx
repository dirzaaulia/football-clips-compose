'use client';

import React from 'react';
import { Mail, Globe, Clock } from 'lucide-react';
import { CorrectionsPolicyNotice, ContactFaqSection } from '@/components/contact/ContactInfoSections';
import { ContactFormSection } from '@/components/contact/ContactFormSection';

export default function ContactPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 text-zinc-300 space-y-10">
      <header className="border-b border-[#334155]/60 pb-6 space-y-2">
        <span className="inline-block px-2.5 py-1 rounded-full text-xs font-semibold bg-[#1E3A8A]/50 text-[#4FC3F7] border border-[#7098F8]/40">
          Get in Touch
        </span>
        <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">Contact Us</h1>
        <p className="text-xs sm:text-sm text-[#94A3B8]">
          Feedback, score or highlight corrections, copyright notices, or general questions.
        </p>
      </header>
      <ContactChannelsGrid />
      <ContactFormSection />
      <CorrectionsPolicyNotice />
      <ContactFaqSection />
    </div>
  );
}

function ContactChannelsGrid() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="bg-[#181C20] border border-[#334155] p-5 rounded-2xl space-y-2">
        <div className="w-9 h-9 rounded-xl bg-[#1E3A8A]/40 text-[#7098F8] flex items-center justify-center">
          <Mail className="w-4 h-4" />
        </div>
        <h3 className="font-bold text-white text-sm">General &amp; Corrections</h3>
        <p className="text-xs text-[#94A3B8] leading-relaxed">
          Report wrong scores, broken highlight links, or share feedback on match reports.
        </p>
        <a href="mailto:hello@dirzaaulia.com" className="text-xs font-bold text-[#7098F8] hover:underline block pt-1">
          hello@dirzaaulia.com
        </a>
      </div>
      <div className="bg-[#181C20] border border-[#334155] p-5 rounded-2xl space-y-2">
        <div className="w-9 h-9 rounded-xl bg-[#1E3A8A]/40 text-[#4FC3F7] flex items-center justify-center">
          <Globe className="w-4 h-4" />
        </div>
        <h3 className="font-bold text-white text-sm">Partnerships &amp; Rights</h3>
        <p className="text-xs text-[#94A3B8] leading-relaxed">
          Advertising inquiries, collaboration ideas, or rights-holder takedown notices.
        </p>
        <a href="mailto:hello@dirzaaulia.com?subject=Inquiry" className="text-xs font-bold text-[#4FC3F7] hover:underline block pt-1">
          hello@dirzaaulia.com
        </a>
      </div>
      <div className="bg-[#181C20] border border-[#334155] p-5 rounded-2xl space-y-2">
        <div className="w-9 h-9 rounded-xl bg-[#1E3A8A]/40 text-emerald-400 flex items-center justify-center">
          <Clock className="w-4 h-4" />
        </div>
        <h3 className="font-bold text-white text-sm">Reply Time</h3>
        <p className="text-xs text-[#94A3B8] leading-relaxed">
          Messages go straight to the founder and are read personally.
        </p>
        <span className="text-xs font-semibold text-emerald-400 block pt-1">Usually within 24–48 hours</span>
      </div>
    </div>
  );
}
