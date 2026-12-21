'use client';

import React, { useState } from 'react';
import { Mail, Globe, Send, CheckCircle2, ShieldCheck, Clock, AlertCircle } from 'lucide-react';
import CustomDropdown from '@/components/common/CustomDropdown';

const CONTACT_API_URL = 'https://api.fc.dirzaaulia.com/v1/contact';

export default function ContactPage() {
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    category: 'Editorial Feedback',
    message: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!formData.name.trim() || !formData.email.trim() || formData.message.trim().length < 10) {
      setErrorMsg('Please enter your name, a valid email, and a message of at least 10 characters.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(CONTACT_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.message || 'Could not send message right now. Please email hello@dirzaaulia.com.');
      }
      setSubmitted(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Something went wrong. Please email hello@dirzaaulia.com.');
    } finally {
      setSubmitting(false);
    }
  };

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
          <span className="text-xs font-semibold text-emerald-400 block pt-1">
            Usually within 24–48 hours
          </span>
        </div>
      </div>

      <section className="bg-[#181C20] border border-[#334155] rounded-3xl p-6 sm:p-8 space-y-6">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Send className="w-4 h-4 text-[#7098F8]" />
            <span>Send a Message</span>
          </h2>
          <p className="text-xs text-[#94A3B8] mt-1">
            Submit directly below—no email app required.
          </p>
        </div>

        {submitted ? (
          <div className="p-6 rounded-2xl bg-[#1E3A8A]/20 border border-[#7098F8]/40 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
            <h3 className="text-sm font-bold text-white">Message received</h3>
            <p className="text-xs text-[#94A3B8]">
              Thanks for reaching out. We will reply to <span className="text-white font-semibold">{formData.email}</span> as soon as possible.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-zinc-300 font-semibold block">Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="Your Name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#101418] border border-[#334155] focus:border-[#7098F8] text-white outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-zinc-300 font-semibold block">Email Address</label>
                <input
                  type="email"
                  required
                  placeholder="you@domain.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#101418] border border-[#334155] focus:border-[#7098F8] text-white outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-zinc-300 font-semibold block text-sm">Topic</label>
              <CustomDropdown<string>
                items={[
                  { value: 'Editorial Feedback', label: 'Match Reports & Feedback' },
                  { value: 'Corrections', label: 'Score or Highlight Correction' },
                  { value: 'Advertising', label: 'Advertising & Partnerships' },
                  { value: 'Copyright', label: 'DMCA / Copyright Inquiry' },
                  { value: 'Technical', label: 'App or Website Support' },
                ]}
                value={formData.category}
                onChange={(cat) => setFormData({ ...formData, category: cat })}
                className="w-full"
                menuWidth="w-full"
                ariaLabel="Select topic"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-zinc-300 font-semibold block">Message</label>
              <textarea
                required
                minLength={10}
                rows={4}
                placeholder="How can we help you?"
                value={formData.message}
                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#101418] border border-[#334155] focus:border-[#7098F8] text-white outline-none resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#1E3A8A] to-[#7098F8] text-white font-bold text-xs hover:brightness-110 disabled:opacity-60 transition-all shadow-[0_0_15px_rgba(112,152,248,0.3)] cursor-pointer"
            >
              {submitting ? 'Sending...' : 'Send Message'}
            </button>
          </form>
        )}
      </section>

      <CorrectionsPolicyNotice />
    </div>
  );
}

function CorrectionsPolicyNotice() {
  return (
    <section className="p-6 rounded-2xl bg-[#101418] border border-[#334155]/60 text-xs sm:text-sm text-[#94A3B8] space-y-4">
      <div className="space-y-2">
        <h2 className="font-bold text-white text-sm flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-[#7098F8]" />
          <span>Corrections &amp; Copyright Notices</span>
        </h2>
        <p className="leading-relaxed">
          If you spot an incorrect final score, wrong goalscorer, or broken highlight link, share the page URL and match date so we can check against public match records and fix it quickly.
        </p>
      </div>
      <div className="space-y-2 pt-3 border-t border-[#334155]/50">
        <h3 className="font-bold text-white text-sm">DMCA &amp; Broadcasters</h3>
        <p className="leading-relaxed">
          Football Highlights &amp; Clips embeds public highlight videos via the official YouTube IFrame Player API and does not host video files. Rights holders may also email{' '}
          <a href="mailto:hello@dirzaaulia.com" className="text-[#7098F8] hover:underline">hello@dirzaaulia.com</a>{' '}
          with the page URL and video ID for prompt review within 24 hours.
        </p>
      </div>
    </section>
  );
}
