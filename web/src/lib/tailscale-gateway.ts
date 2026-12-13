'use client';

import { API_GATEWAY_URL, TAILSCALE_GATEWAY_URL } from './site-config';

const CF_ACCESS_ADMIN_BASE_URL = '/telemetry-api';
let activeAdminBaseUrl = API_GATEWAY_URL;
let tailscaleProbePromise: Promise<boolean> | null = null;

function isCloudflareAccessHost(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.location.hostname === 'dirzaaulia.com' ||
    window.location.hostname === 'fc.dirzaaulia.com'
  );
}

function hasStoredAdminBearer(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(
      sessionStorage.getItem('fc-admin-token') || localStorage.getItem('fc-auth-session'),
    );
  } catch {
    return false;
  }
}

export function getAdminGatewayBaseUrl(): string {
  if (activeAdminBaseUrl === TAILSCALE_GATEWAY_URL) {
    return TAILSCALE_GATEWAY_URL;
  }
  if (hasStoredAdminBearer()) {
    return API_GATEWAY_URL;
  }
  if (isCloudflareAccessHost()) {
    return CF_ACCESS_ADMIN_BASE_URL;
  }
  return activeAdminBaseUrl;
}

export function isUsingTailscaleGateway(): boolean {
  return activeAdminBaseUrl === TAILSCALE_GATEWAY_URL;
}

export async function probeTailscaleAdminGateway(): Promise<boolean> {
  if (typeof window === 'undefined' || !TAILSCALE_GATEWAY_URL) return false;
  if (activeAdminBaseUrl === TAILSCALE_GATEWAY_URL) return true;
  if (!tailscaleProbePromise) {
    tailscaleProbePromise = fetch(`${TAILSCALE_GATEWAY_URL}/v1/admin/table/telemetry_state?limit=1`, {
      method: 'GET',
      credentials: 'include',
      signal: AbortSignal.timeout(1_800),
    })
      .then((res) => {
        if (res.ok) {
          activeAdminBaseUrl = TAILSCALE_GATEWAY_URL;
          return true;
        }
        return false;
      })
      .catch(() => false)
      .finally(() => {
        tailscaleProbePromise = null;
      });
  }
  return tailscaleProbePromise;
}
