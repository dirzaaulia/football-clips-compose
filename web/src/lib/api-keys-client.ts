'use client';

import { API_GATEWAY_URL } from './site-config';

export interface ApiKeyItem {
  id: string;
  key_prefix: string;
  owner_name: string;
  owner_email: string;
  plan_tier: 'FREE' | 'PRO' | 'ENTERPRISE';
  rpm_limit: number;
  daily_quota: number;
  status: 'ACTIVE' | 'SUSPENDED' | 'REVOKED';
  suspend_reason?: string;
  created_at: string;
  last_used_at?: string;
  today_requests: number;
}

export interface ApiAbuseItem {
  id: number;
  key_id: string;
  key_prefix: string;
  owner_name: string;
  rule_code: string;
  severity: 'WARN' | 'CRITICAL';
  details: Record<string, unknown>;
  action_taken: string;
  created_at: string;
}

function adminHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const tok = sessionStorage.getItem('fc-admin-token') || localStorage.getItem('fc-auth-session');
    return tok ? { Authorization: `Bearer ${tok}` } : {};
  } catch {
    return {};
  }
}

async function gwFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_GATEWAY_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...adminHeaders(), ...init.headers },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(body.message || `HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

export async function adminListApiKeys(): Promise<ApiKeyItem[]> {
  const data = await gwFetch<{ keys: ApiKeyItem[] }>('/v1/admin/api-keys');
  return data.keys || [];
}

export function adminCreateApiKey(payload: {
  owner_name: string;
  owner_email: string;
  plan_tier: 'FREE' | 'PRO' | 'ENTERPRISE';
  rpm_limit?: number;
  daily_quota?: number;
}): Promise<{ key: ApiKeyItem; raw_key: string }> {
  return gwFetch('/v1/admin/api-keys', { method: 'POST', body: JSON.stringify(payload) });
}

export function adminSetApiKeyStatus(id: string, action: 'suspend' | 'unsuspend', reason?: string): Promise<void> {
  return gwFetch(`/v1/admin/api-keys/${encodeURIComponent(id)}/${action}`, {
    method: 'POST',
    body: JSON.stringify({ reason: reason || '' }),
  });
}

export function adminDeleteApiKey(id: string): Promise<void> {
  return gwFetch(`/v1/admin/api-keys/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function adminListApiAbuse(): Promise<ApiAbuseItem[]> {
  const data = await gwFetch<{ events: ApiAbuseItem[] }>('/v1/admin/api-abuse');
  return data.events || [];
}
