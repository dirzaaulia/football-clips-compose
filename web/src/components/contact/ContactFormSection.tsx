'use client';

import React, { useState } from 'react';
import { Send, CheckCircle2, AlertCircle } from 'lucide-react';
import CustomDropdown from '@/components/common/CustomDropdown';

const CONTACT_API_URL = 'https://api.fc.dirzaaulia.com/v1/contact';

const TOPIC_ITEMS = [
  { value: 'Editorial Feedback', label: 'Match Reports & Feedback' },
  { value: 'Corrections', label: 'Score or Highlight Correction' },
  { value: 'Advertising', label: 'Advertising & Partnerships' },
  { value: 'Copyright', label: 'DMCA / Copyright Inquiry' },
  { value: 'Technical', label: 'App or Website Support' },
];

type ContactData = { name: string; email: string; category: string; message: string };

async function postContactInquiry(formData: ContactData): Promise<void> {
  const res = await fetch(CONTACT_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(formData),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.message || 'Could not send message right now. Please email hello@dirzaaulia.com.');
  }
}

export function ContactFormSection() {
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [formData, setFormData] = useState<ContactData>({ name: '', email: '', category: 'Editorial Feedback', message: '' });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!formData.name.trim() || !formData.email.trim() || formData.message.trim().length < 10) {
      setErrorMsg('Please enter your name, a valid email, and a message of at least 10 characters.');
      return;
    }
    setSubmitting(true);
    try {
      await postContactInquiry(formData);
      setSubmitted(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Something went wrong. Please email hello@dirzaaulia.com.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="bg-[#181C20] border border-[#334155] rounded-3xl p-6 sm:p-8 space-y-6">
      <div>
        <h2 className="text-lg font-bold text-white flex items-center gap-2"><Send className="w-4 h-4 text-[#7098F8]" /><span>Send a Message</span></h2>
        <p className="text-xs text-[#94A3B8] mt-1">Submit directly below—no email app required.</p>
      </div>
      {submitted ? <ContactSuccessCard email={formData.email} /> : (
        <ContactFormFields formData={formData} setFormData={setFormData} errorMsg={errorMsg} submitting={submitting} onSubmit={handleSubmit} />
      )}
    </section>
  );
}

function ContactSuccessCard({ email }: { email: string }) {
  return (
    <div className="p-6 rounded-2xl bg-[#1E3A8A]/20 border border-[#7098F8]/40 text-center space-y-2">
      <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
      <h3 className="text-sm font-bold text-white">Message received</h3>
      <p className="text-xs text-[#94A3B8]">
        Thanks for reaching out. We will reply to <span className="text-white font-semibold">{email}</span> as soon as possible.
      </p>
    </div>
  );
}

function ContactNameEmailRow({ formData, setFormData }: { formData: ContactData; setFormData: React.Dispatch<React.SetStateAction<ContactData>> }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div className="space-y-1.5">
        <label className="text-zinc-300 font-semibold block">Full Name</label>
        <input type="text" required placeholder="Your Name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl bg-[#101418] border border-[#334155] focus:border-[#7098F8] text-white outline-none" />
      </div>
      <div className="space-y-1.5">
        <label className="text-zinc-300 font-semibold block">Email Address</label>
        <input type="email" required placeholder="you@domain.com" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl bg-[#101418] border border-[#334155] focus:border-[#7098F8] text-white outline-none" />
      </div>
    </div>
  );
}

function ContactFormFields({ formData, setFormData, errorMsg, submitting, onSubmit }: {
  formData: ContactData; setFormData: React.Dispatch<React.SetStateAction<ContactData>>;
  errorMsg: string; submitting: boolean; onSubmit: (e: React.FormEvent) => void;
}) {
  return (
    <form onSubmit={onSubmit} className="space-y-4 text-xs">
      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" /><span>{errorMsg}</span>
        </div>
      )}
      <ContactNameEmailRow formData={formData} setFormData={setFormData} />
      <div className="space-y-1.5">
        <label className="text-zinc-300 font-semibold block text-sm">Topic</label>
        <CustomDropdown<string> items={TOPIC_ITEMS} value={formData.category} onChange={(cat) => setFormData({ ...formData, category: cat })} className="w-full" menuWidth="w-full" ariaLabel="Select topic" />
      </div>
      <div className="space-y-1.5">
        <label className="text-zinc-300 font-semibold block">Message</label>
        <textarea required minLength={10} rows={4} placeholder="How can we help you?" value={formData.message} onChange={(e) => setFormData({ ...formData, message: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl bg-[#101418] border border-[#334155] focus:border-[#7098F8] text-white outline-none resize-none" />
      </div>
      <button type="submit" disabled={submitting} className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#1E3A8A] to-[#7098F8] text-white font-bold text-xs hover:brightness-110 disabled:opacity-60 transition-all shadow-[0_0_15px_rgba(112,152,248,0.3)] cursor-pointer">
        {submitting ? 'Sending...' : 'Send Message'}
      </button>
    </form>
  );
}
