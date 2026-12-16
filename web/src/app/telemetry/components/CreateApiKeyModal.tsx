'use client';

import React, { useState } from 'react';
import { X, Copy, Check, KeyRound } from 'lucide-react';
import { adminCreateApiKey } from '@/lib/api-keys-client';

type PlanTier = 'FREE' | 'PRO' | 'ENTERPRISE';

const FIELD_CLASS = 'mt-1 w-full bg-[#0A0A0C] border border-white/10 rounded-lg px-3 py-2 text-sm text-white';
const PLAN_OPTIONS: ReadonlyArray<[PlanTier, string]> = [
  ['FREE', 'FREE — 10 RPM / 100 req/day'],
  ['PRO', 'PRO — 60 RPM / 10,000 req/day'],
  ['ENTERPRISE', 'ENTERPRISE — 300 RPM / 100,000 req/day'],
];

interface CreateApiKeyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
}

function useCreateApiKeyForm(onClose: () => void, onCreated: () => void) {
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [planTier, setPlanTier] = useState<PlanTier>('FREE');
  const [rawKey, setRawKey] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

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

  const fields = { ownerName, setOwnerName, ownerEmail, setOwnerEmail, planTier, setPlanTier, saving, err };
  return { rawKey, fields, handleSubmit, handleClose };
}

type CreateKeyFields = ReturnType<typeof useCreateApiKeyForm>['fields'];

export function CreateApiKeyModal({ isOpen, onClose, onCreated }: CreateApiKeyModalProps) {
  const { rawKey, fields, handleSubmit, handleClose } = useCreateApiKeyForm(onClose, onCreated);
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#121316] border border-white/10 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-white font-semibold">
            <KeyRound className="w-4 h-4 text-[#DFFF00]" />
            <span>Issue Commercial API Key</span>
          </div>
          <button onClick={handleClose} className="text-white/60 hover:text-white"><X className="w-4 h-4" /></button>
        </div>

        {rawKey ? (
          <RawKeyReveal rawKey={rawKey} onDone={handleClose} />
        ) : (
          <CreateKeyForm fields={fields} onSubmit={handleSubmit} />
        )}
      </div>
    </div>
  );
}

function RawKeyReveal({ rawKey, onDone }: { rawKey: string; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-3">
      <p className="text-xs text-[#F59E0B] bg-[#F59E0B]/10 border border-[#F59E0B]/30 rounded-lg p-2.5">
        Copy this key now. For security, only the SHA-256 hash is stored and it cannot be shown again.
      </p>
      <div className="flex items-center gap-2 bg-[#0A0A0C] border border-white/10 rounded-lg p-2.5">
        <code className="text-xs text-[#DFFF00] font-mono flex-1 break-all">{rawKey}</code>
        <button
          onClick={() => { void navigator.clipboard.writeText(rawKey); setCopied(true); }}
          className="px-2.5 py-1 rounded bg-[#1A1C22] hover:bg-white/15 text-xs text-white flex items-center gap-1"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-[#DFFF00]" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <button onClick={onDone} className="w-full py-2 rounded-lg bg-[#DFFF00] hover:bg-[#DFFF00]/85 text-[#0A0A0C] text-sm font-medium">
        Done
      </button>
    </div>
  );
}

function CreateKeyForm({ fields, onSubmit }: { fields: CreateKeyFields; onSubmit: (e: React.FormEvent) => void }) {
  const { ownerName, setOwnerName, ownerEmail, setOwnerEmail, planTier, setPlanTier, saving, err } = fields;
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      {err && <p className="text-xs text-[#FF2E4D] bg-[#FF2E4D]/10 border border-[#FF2E4D]/30 rounded-lg p-2">{err}</p>}
      <div>
        <label className="text-xs text-white/60">Buyer / Organization Name</label>
        <input
          required value={ownerName} onChange={(e) => setOwnerName(e.target.value)}
          placeholder="e.g. Acme Sports App"
          className={FIELD_CLASS}
        />
      </div>
      <div>
        <label className="text-xs text-white/60">Contact Email</label>
        <input
          type="email" value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)}
          placeholder="dev@acme.io"
          className={FIELD_CLASS}
        />
      </div>
      <PlanTierSelect value={planTier} onChange={setPlanTier} />
      <button
        type="submit" disabled={saving}
        className="w-full py-2 rounded-lg bg-[#DFFF00] hover:bg-[#DFFF00]/85 disabled:opacity-50 text-[#0A0A0C] text-sm font-medium"
      >
        {saving ? 'Generating...' : 'Generate API Key'}
      </button>
    </form>
  );
}

function PlanTierSelect({ value, onChange }: { value: PlanTier; onChange: (tier: PlanTier) => void }) {
  return (
    <div>
      <label className="text-xs text-white/60">Plan Tier</label>
      <select
        value={value} onChange={(e) => onChange(e.target.value as PlanTier)}
        className={FIELD_CLASS}
      >
        {PLAN_OPTIONS.map(([value, label]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>
    </div>
  );
}
