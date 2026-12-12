'use client';

import { API_GATEWAY_URL } from './site-config';
import { getAdminGatewayBaseUrl } from './tailscale-gateway';

export interface GatewayProfile {
  id: string;
  email?: string;
  display_name?: string;
  avatar_url?: string;
  is_premium: boolean;
}

export interface GoogleAuthGatewayResponse {
  session_token: string;
  profile: GatewayProfile;
}

export interface EntitlementGatewayResponse {
  user_id: string;
  email?: string;
  is_premium: boolean;
  checked_at: string;
}

export interface TaxonomyEntryPayload {
  id: string;
  category: string;
  language: string;
  terms: string[];
  regex_patterns?: string[];
  override_if_positive_highlight?: boolean;
  rejection_label?: string;
}

export interface CrashReportPayload {
  device_id?: string;
  app_version: string;
  version_code: number;
  platform: string;
  error_type: string;
  error_message: string;
  stack_trace: string;
  device_model: string;
  os_version: string;
}

function getAdminAuthHeader(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const token =
      sessionStorage.getItem('fc-admin-token') ||
      localStorage.getItem('fc-auth-session');
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

async function extractGatewayErrorMessage(res: Response): Promise<string> {
  let message = `Gateway error (${res.status})`;
  try {
    const errBody = (await res.json()) as { message?: string };
    if (errBody?.message) message = errBody.message;
  } catch {
    // Ignore parse failures
  }
  return message;
}

async function requestGateway<T>(
  path: string,
  options: RequestInit & { timeoutMs?: number; includeCredentials?: boolean } = {},
): Promise<T> {
  const { timeoutMs = 10_000, headers, includeCredentials, ...rest } = options;
  const isAdminPath = path.startsWith('/v1/admin/');
  const baseUrl = isAdminPath ? getAdminGatewayBaseUrl() : API_GATEWAY_URL;
  const isCfAccessProxy = isAdminPath && baseUrl === '/telemetry-api';
  const adminHeaders = isAdminPath ? getAdminAuthHeader() : {};
  let res: Response;
  try {
    res = await fetch(`${baseUrl}${path}`, {
      ...rest,
      ...(includeCredentials ? { credentials: 'include' as const } : {}),
      ...(isCfAccessProxy ? { redirect: 'manual' as const } : {}),
      headers: {
        'Content-Type': 'application/json',
        ...adminHeaders,
        ...headers,
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err: unknown) {
    if (err instanceof TypeError) {
      throw new Error('Gateway unreachable or origin blocked by CORS');
    }
    throw err;
  }
  if (res.type === 'opaqueredirect' || (res.status >= 300 && res.status < 400)) {
    throw new Error('Cloudflare Zero Trust session required');
  }
  if (!res.ok) {
    throw new Error(await extractGatewayErrorMessage(res));
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export function exchangeGoogleIdToken(idToken: string): Promise<GoogleAuthGatewayResponse> {
  return requestGateway<GoogleAuthGatewayResponse>('/v1/auth/google', {
    method: 'POST',
    body: JSON.stringify({ id_token: idToken }),
  });
}

export function fetchEntitlementStatus(sessionToken: string): Promise<EntitlementGatewayResponse> {
  return requestGateway<EntitlementGatewayResponse>('/v1/me/entitlement', {
    method: 'GET',
    headers: { Authorization: `Bearer ${sessionToken}` },
  });
}

export function postAnalyticsEvent(event: {
  event_name: string;
  user_id?: string | null;
  device_id?: string | null;
  platform: string;
  payload: Record<string, unknown>;
}): Promise<void> {
  return requestGateway<void>('/v1/analytics/events', {
    method: 'POST',
    body: JSON.stringify(event),
    keepalive: true,
    timeoutMs: 5_000,
  });
}

export function postCrashReport(crash: CrashReportPayload): Promise<void> {
  return requestGateway<void>('/v1/crashes', {
    method: 'POST',
    body: JSON.stringify(crash),
    keepalive: true,
    timeoutMs: 5_000,
  });
}

export function postClubFollow(input: {
  device_id: string;
  club_id: number;
  platform: string;
  app_version?: string;
  fcm_token?: string;
}): Promise<void> {
  return requestGateway<void>('/v1/follows', {
    method: 'POST',
    body: JSON.stringify(input),
    keepalive: true,
    timeoutMs: 5_000,
  });
}

export function deleteClubFollow(deviceId: string, clubId: number): Promise<void> {
  const qs = new URLSearchParams({ device_id: deviceId, club_id: String(clubId) }).toString();
  return requestGateway<void>(`/v1/follows?${qs}`, {
    method: 'DELETE',
    keepalive: true,
    timeoutMs: 5_000,
  });
}

export function postHighlightReport(input: {
  match_id: number;
  home_team_name?: string;
  away_team_name?: string;
  competition_name?: string;
  reported_video_id: string;
  reason: string;
  note?: string;
  device_id?: string;
}): Promise<{ id: number; status: string }> {
  return requestGateway<{ id: number; status: string }>('/v1/reports', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function adminOverrideMatch(matchId: string | number, highlightVideoId: string): Promise<void> {
  return requestGateway<void>(`/v1/admin/matches/${encodeURIComponent(String(matchId))}/override`, {
    method: 'POST',
    includeCredentials: true,
    body: JSON.stringify({ highlight_video_id: highlightVideoId }),
  });
}

export function adminUpsertTaxonomy(entry: TaxonomyEntryPayload): Promise<void> {
  return requestGateway<void>('/v1/admin/taxonomy', {
    method: 'POST',
    includeCredentials: true,
    body: JSON.stringify(entry),
  });
}

export function adminPurgeCache(): Promise<void> {
  return requestGateway<void>('/v1/admin/cache/purge', {
    method: 'POST',
    includeCredentials: true,
    body: '{}',
  });
}

export function adminClearTelemetry(): Promise<void> {
  return requestGateway<void>('/v1/admin/telemetry/clear', {
    method: 'POST',
    includeCredentials: true,
    body: '{}',
  });
}

export function adminRenewWebSub(): Promise<void> {
  return requestGateway<void>('/v1/admin/websub/renew', {
    method: 'POST',
    includeCredentials: true,
    body: '{}',
  });
}

export function adminFetchAnalytics<T>(): Promise<T> {
  return requestGateway<T>('/v1/admin/analytics', {
    method: 'GET',
    includeCredentials: true,
  });
}

export function adminReadTable<T>(table: string, limit = 200): Promise<T[]> {
  return requestGateway<T[]>(
    `/v1/admin/table/${encodeURIComponent(table)}?limit=${Math.max(1, Math.min(limit, 1000))}`,
    {
      method: 'GET',
      includeCredentials: true,
    },
  );
}
