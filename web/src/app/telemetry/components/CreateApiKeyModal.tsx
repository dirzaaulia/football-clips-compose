'use client';

import React, { useState } from 'react';
import { X, Copy, Check, KeyRound } from 'lucide-react';
import { adminCreateApiKey } from '@/lib/api-keys-client';

interface CreateApiKeyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export function CreateApiKeyModal({ isOpen, onClose, onCreated }: CreateApiKeyModalProps) {
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [planTier, setPlanTier] = useState<'FREE' | 'PRO' | 'ENTERPRISE'>('FREE');
  const [rawKey, setRawKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      const res = await adminCreateApiKey({ owner_name: ownerName, owner_email: ownerEmail, plan_tier: planTier });
      setRawKey(res.raw_key);
      onCreated();
    } catch (ex: unknown) {
      setErr(ex instanceof Error ? ex.message : 'Failed to create API key');
    } finally {
      setSaving(false);
    }
  };

  const handleClose = () => {
    setRawKey(null);
    setOwnerName('');
    setOwnerEmail('');
    setErr(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-slate-100 font-semibold">
            <KeyRound className="w-4 h-4 text-emerald-400" />
            <span>Issue Commercial API Key</span>
          </div>
          <button onClick={handleClose} className="text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
        </div>

        {rawKey ? (
          <div className="space-y-3">
            <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg p-2.5">
              Copy this key now. For security, only the SHA-256 hash is stored and it cannot be shown again.
            </p>
            <div className="flex items-center gap-2 bg-slate-950 border border-slate-700 rounded-lg p-2.5">
              <code className="text-xs text-emerald-400 font-mono flex-1 break-all">{rawKey}</code>
              <button
                onClick={() => { navigator.clipboard.writeText(rawKey); setCopied(true); }}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <button onClick={handleClose} className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-sm font-medium">
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            {err && <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg p-2">{err}</p>}
            <div>
              <label className="text-xs text-slate-400">Buyer / Organization Name</label>
              <input
                required value={ownerName} onChange={(e) => setOwnerName(e.target.value)}
                placeholder="e.g. Acme Sports App"
                className="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400">Contact Email</label>
              <input
                type="email" value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)}
                placeholder="dev@acme.io"
                className="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400">Plan Tier</label>
              <select
                value={planTier} onChange={(e) => setPlanTier(e.target.value as 'FREE' | 'PRO' | 'ENTERPRISE')}
                className="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100"
              >
                <option value="FREE">FREE — 10 RPM / 100 req/day</option>
                <option value="PRO">PRO — 60 RPM / 10,000 req/day</option>
                <option value="ENTERPRISE">ENTERPRISE — 300 RPM / 100,000 req/day</option>
              </select>
            </div>
            <button
              type="submit" disabled={saving}
              className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-sm font-medium"
            >
              {saving ? 'Generating...' : 'Generate API Key'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
