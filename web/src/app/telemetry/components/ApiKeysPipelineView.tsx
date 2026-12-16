'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { KeyRound, ShieldAlert, Plus, PauseCircle, PlayCircle, Trash2, ExternalLink } from 'lucide-react';
import {
  ApiKeyItem,
  ApiAbuseItem,
  adminListApiKeys,
  adminListApiAbuse,
  adminSetApiKeyStatus,
  adminDeleteApiKey,
} from '@/lib/api-keys-client';
import { API_GATEWAY_URL } from '@/lib/site-config';
import { CreateApiKeyModal } from './CreateApiKeyModal';


const errorMessage = (ex: unknown) => (ex instanceof Error ? ex.message : 'Failed to load API keys');

function useApiKeysAdmin() {
  const [keys, setKeys] = useState<ApiKeyItem[]>([]);
  const [abuses, setAbuses] = useState<ApiAbuseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [k, a] = await Promise.all([adminListApiKeys(), adminListApiAbuse()]);
      setKeys(k);
      setAbuses(a);
      setErr(null);
    } catch (ex: unknown) {
      setErr(errorMessage(ex));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.all([adminListApiKeys(), adminListApiAbuse()])
      .then(([k, a]) => { setKeys(k); setAbuses(a); setErr(null); })
      .catch((ex: unknown) => setErr(errorMessage(ex)))
      .finally(() => setLoading(false));
  }, []);

  const toggleStatus = async (k: ApiKeyItem) => {
    const action = k.status === 'ACTIVE' ? 'suspend' : 'unsuspend';
    await adminSetApiKeyStatus(k.id, action, action === 'suspend' ? 'Manual admin suspension' : undefined);
    await loadData();
  };

  const handleDelete = async (id: string) => {
    await adminDeleteApiKey(id);
    await loadData();
  };

  return { keys, abuses, loading, err, loadData, toggleStatus, handleDelete };
}

export function ApiKeysPipelineView() {
  const { keys, abuses, loading, err, loadData, toggleStatus, handleDelete } = useApiKeysAdmin();
  const [isModalOpen, setIsModalOpen] = useState(false);

  return (
    <div className="space-y-5">
      <ApiKeysHeader onIssue={() => setIsModalOpen(true)} />
      {err && <div className="text-xs text-[#FF2E4D] bg-[#FF2E4D]/10 border border-[#FF2E4D]/30 rounded-xl p-3">{err}</div>}
      <ApiKeysTable keys={keys} loading={loading} onToggle={toggleStatus} onDelete={handleDelete} />
      <AbuseAnomalyFeed abuses={abuses} />
      <CreateApiKeyModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} onCreated={() => void loadData()} />
    </div>
  );
}

function ApiKeysHeader({ onIssue }: { onIssue: () => void }) {
  return (
    <div className="bg-[#121316]/90 border border-white/10 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <KeyRound className="w-5 h-5 text-[#DFFF00]" />
          Commercial Data API Keys &amp; Abuse Guard
        </h2>
        <p className="text-xs text-white/60 mt-0.5">
          SHA-256 hashed keys, tiered RPM + daily quotas, and automated multi-IP / scraping detection.
        </p>
      </div>
      <div className="flex items-center gap-2">
        <a
          href={`${API_GATEWAY_URL}/v1/docs`}
          target="_blank"
          rel="noreferrer"
          className="px-3 py-2 rounded-xl bg-[#1A1C22] hover:bg-white/15 text-xs font-medium text-white flex items-center gap-1.5"
        >
          <ExternalLink className="w-3.5 h-3.5" /> Scalar API Docs
        </a>
        <button
          onClick={onIssue}
          className="px-3.5 py-2 rounded-xl bg-[#DFFF00] hover:bg-[#DFFF00]/85 text-xs font-semibold text-[#0A0A0C] flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Issue API Key
        </button>
      </div>
    </div>
  );
}

interface ApiKeysTableProps {
  keys: ApiKeyItem[];
  loading: boolean;
  onToggle: (k: ApiKeyItem) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

function ApiKeysTable({ keys, loading, onToggle, onDelete }: ApiKeysTableProps) {
  return (
    <div className="bg-[#121316]/90 border border-white/10 rounded-2xl overflow-hidden">
      <div className="px-5 py-3 border-b border-white/10 flex items-center justify-between">
        <span className="text-sm font-semibold text-white">Issued API Keys ({keys.length})</span>
        <span className="text-xs text-white/45">{loading ? 'Refreshing...' : 'Live PostgreSQL State'}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#0A0A0C]/60 text-white/60 uppercase">
            <tr>
              <th className="px-4 py-2.5">Buyer / Prefix</th>
              <th className="px-4 py-2.5">Tier</th>
              <th className="px-4 py-2.5">Today Quota</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {keys.map((k) => (
              <ApiKeyRow key={k.id} k={k} onToggle={onToggle} onDelete={onDelete} />
            ))}
            {keys.length === 0 && !loading && (
              <tr><td colSpan={5} className="px-4 py-6 text-center text-white/45">No commercial API keys issued yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ApiKeyRow({ k, onToggle, onDelete }: { k: ApiKeyItem } & Pick<ApiKeysTableProps, 'onToggle' | 'onDelete'>) {
  const pct = k.daily_quota > 0 ? Math.min(100, Math.round((k.today_requests / k.daily_quota) * 100)) : 0;
  return (
    <tr className="hover:bg-white/10">
      <td className="px-4 py-3">
        <div className="font-medium text-white">{k.owner_name}</div>
        <div className="text-xs font-mono text-white/60">{k.key_prefix}... {k.owner_email && `• ${k.owner_email}`}</div>
      </td>
      <td className="px-4 py-3">
        <span className="px-2 py-0.5 rounded bg-[#1A1C22] text-white font-semibold">{k.plan_tier}</span>
        <div className="text-xs text-white/60 mt-0.5">{k.rpm_limit} RPM</div>
      </td>
      <td className="px-4 py-3 w-44">
        <div className="flex justify-between text-xs text-white/80 mb-1">
          <span>{k.today_requests.toLocaleString()}</span>
          <span className="text-white/45">/ {k.daily_quota.toLocaleString()}</span>
        </div>
        <div className="h-1.5 bg-[#1A1C22] rounded-full overflow-hidden">
          <div className="h-full bg-[#DFFF00]" style={{ width: `${pct}%` }} />
        </div>
      </td>
      <td className="px-4 py-3">
        <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
          k.status === 'ACTIVE' ? 'bg-[#DFFF00]/20 text-[#DFFF00]' : 'bg-[#FF2E4D]/20 text-[#FF2E4D]'
        }`}>
          {k.status}
        </span>
        {k.suspend_reason && <div className="text-xs text-[#FF2E4D] mt-0.5">{k.suspend_reason}</div>}
      </td>
      <td className="px-4 py-3 text-right space-x-1.5">
        <button onClick={() => void onToggle(k)} title={k.status === 'ACTIVE' ? 'Suspend' : 'Reactivate'} className="p-1.5 rounded bg-[#1A1C22] hover:bg-white/15 text-white">
          {k.status === 'ACTIVE' ? <PauseCircle className="w-3.5 h-3.5 text-[#F59E0B]" /> : <PlayCircle className="w-3.5 h-3.5 text-[#DFFF00]" />}
        </button>
        <button onClick={() => void onDelete(k.id)} title="Delete Key" className="p-1.5 rounded bg-[#1A1C22] hover:bg-[#FF2E4D]/60 text-[#FF2E4D]">
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </td>
    </tr>
  );
}

function AbuseAnomalyFeed({ abuses }: { abuses: ApiAbuseItem[] }) {
  return (
    <div className="bg-[#121316]/90 border border-white/10 rounded-2xl p-5 space-y-3">
      <div className="flex items-center gap-2 text-sm font-semibold text-white">
        <ShieldAlert className="w-4 h-4 text-[#FF2E4D]" />
        Cheat &amp; Abuse Anomaly Feed ({abuses.length})
      </div>
      {abuses.length === 0 ? (
        <p className="text-xs text-white/45">No anomalous key sharing, deep scraping, or error spikes detected.</p>
      ) : (
        <div className="space-y-2">
          {abuses.map((a) => (
            <div key={a.id} className="p-3 rounded-xl bg-[#0A0A0C]/70 border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-mono text-[#FF2E4D] font-semibold">{a.rule_code}</span>
                <span className="text-white/60 ml-2">{a.owner_name} ({a.key_prefix}...)</span>
                <div className="text-xs text-white/45 mt-0.5">{JSON.stringify(a.details)}</div>
              </div>
              <span className="px-2 py-0.5 rounded bg-[#FF2E4D]/20 text-[#FF2E4D] font-semibold">{a.action_taken}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
