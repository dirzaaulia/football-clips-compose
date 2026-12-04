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

export function ApiKeysPipelineView() {
  const [keys, setKeys] = useState<ApiKeyItem[]>([]);
  const [abuses, setAbuses] = useState<ApiAbuseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [k, a] = await Promise.all([adminListApiKeys(), adminListApiAbuse()]);
      setKeys(k);
      setAbuses(a);
      setErr(null);
    } catch (ex: unknown) {
      setErr(ex instanceof Error ? ex.message : 'Failed to load API keys');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.all([adminListApiKeys(), adminListApiAbuse()])
      .then(([k, a]) => { setKeys(k); setAbuses(a); setErr(null); })
      .catch((ex: unknown) => setErr(ex instanceof Error ? ex.message : 'Failed to load API keys'))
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

  return (
    <div className="space-y-5">
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-emerald-400" />
            Commercial Data API Keys &amp; Abuse Guard
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            SHA-256 hashed keys, tiered RPM + daily quotas, and automated multi-IP / scraping detection.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href={`${API_GATEWAY_URL}/v1/docs`}
            target="_blank"
            rel="noreferrer"
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Scalar API Docs
          </a>
          <button
            onClick={() => setIsModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Issue API Key
          </button>
        </div>
      </div>

      {err && <div className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl p-3">{err}</div>}

      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between">
          <span className="text-sm font-semibold text-slate-200">Issued API Keys ({keys.length})</span>
          <span className="text-xs text-slate-500">{loading ? 'Refreshing...' : 'Live PostgreSQL State'}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/60 text-slate-400 uppercase">
              <tr>
                <th className="px-4 py-2.5">Buyer / Prefix</th>
                <th className="px-4 py-2.5">Tier</th>
                <th className="px-4 py-2.5">Today Quota</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {keys.map((k) => {
                const pct = k.daily_quota > 0 ? Math.min(100, Math.round((k.today_requests / k.daily_quota) * 100)) : 0;
                return (
                  <tr key={k.id} className="hover:bg-slate-800/30">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-100">{k.owner_name}</div>
                      <div className="text-[11px] font-mono text-slate-400">{k.key_prefix}... {k.owner_email && `• ${k.owner_email}`}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 font-semibold">{k.plan_tier}</span>
                      <div className="text-[11px] text-slate-400 mt-0.5">{k.rpm_limit} RPM</div>
                    </td>
                    <td className="px-4 py-3 w-44">
                      <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                        <span>{k.today_requests.toLocaleString()}</span>
                        <span className="text-slate-500">/ {k.daily_quota.toLocaleString()}</span>
                      </div>
                      <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                        k.status === 'ACTIVE' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                      }`}>
                        {k.status}
                      </span>
                      {k.suspend_reason && <div className="text-[10px] text-rose-400 mt-0.5">{k.suspend_reason}</div>}
                    </td>
                    <td className="px-4 py-3 text-right space-x-1.5">
                      <button onClick={() => void toggleStatus(k)} title={k.status === 'ACTIVE' ? 'Suspend' : 'Reactivate'} className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200">
                        {k.status === 'ACTIVE' ? <PauseCircle className="w-3.5 h-3.5 text-amber-400" /> : <PlayCircle className="w-3.5 h-3.5 text-emerald-400" />}
                      </button>
                      <button onClick={() => void handleDelete(k.id)} title="Delete Key" className="p-1.5 rounded bg-slate-800 hover:bg-rose-900/60 text-rose-400">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {keys.length === 0 && !loading && (
                <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-500">No commercial API keys issued yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
          <ShieldAlert className="w-4 h-4 text-rose-400" />
          Cheat &amp; Abuse Anomaly Feed ({abuses.length})
        </div>
        {abuses.length === 0 ? (
          <p className="text-xs text-slate-500">No anomalous key sharing, deep scraping, or error spikes detected.</p>
        ) : (
          <div className="space-y-2">
            {abuses.map((a) => (
              <div key={a.id} className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-mono text-rose-400 font-semibold">{a.rule_code}</span>
                  <span className="text-slate-400 ml-2">{a.owner_name} ({a.key_prefix}...)</span>
                  <div className="text-[11px] text-slate-500 mt-0.5">{JSON.stringify(a.details)}</div>
                </div>
                <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 font-semibold">{a.action_taken}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <CreateApiKeyModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} onCreated={() => void loadData()} />
    </div>
  );
}
