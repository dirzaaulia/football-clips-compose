'use client';

import { exchangeGoogleIdToken, fetchEntitlementStatus } from './api-gateway';
import { isProUser, setProUser } from './pro-status';

export interface AuthUser {
  id: string;
  email: string;
  display_name?: string;
  avatar_url?: string;
  is_premium?: boolean;
}

export type User = AuthUser;

export interface UserProfile {
  id: string;
  email?: string;
  is_premium: boolean;
}

export const GOOGLE_CLIENT_ID =
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
  '519310318914-pushb78f44ug1a28m2oggunpck5annl8.apps.googleusercontent.com';

const STORAGE_KEY = 'fc-auth-user';
const SESSION_TOKEN_KEY = 'fc-auth-session';

/**
 * Decodes Google ID Token JWT payload claims for preview metadata only.
 * Cryptographic verification always happens server-side on Go API Gateway.
 */
export function decodeGoogleJwt(token: string): {
  sub: string;
  email: string;
  name?: string;
  picture?: string;
} | null {
  try {
    const base64Url = token.split('.')[1];
    if (!base64Url) return null;
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join(''),
    );
    return JSON.parse(jsonPayload) as {
      sub: string;
      email: string;
      name?: string;
      picture?: string;
    };
  } catch (err) {
    console.error('Failed to decode Google ID Token:', err);
    return null;
  }
}

/**
 * Exchanges Google ID token through Go API Gateway `/v1/auth/google` and persists verified session.
 */
export async function signInWithGoogleIdToken(idToken: string): Promise<AuthUser | null> {
  if (typeof window === 'undefined') return null;

  const claims = decodeGoogleJwt(idToken);
  if (!claims?.sub) {
    throw new Error('Invalid Google credential token received.');
  }

  const gatewayRes = await exchangeGoogleIdToken(idToken);
  const user: AuthUser = {
    id: gatewayRes.profile.id,
    email: gatewayRes.profile.email || claims.email || '',
    display_name: gatewayRes.profile.display_name || claims.name || '',
    avatar_url: gatewayRes.profile.avatar_url || claims.picture || '',
    is_premium: Boolean(gatewayRes.profile.is_premium),
  };

  localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
  localStorage.setItem(SESSION_TOKEN_KEY, gatewayRes.session_token);
  setProUser(Boolean(user.is_premium));

  window.dispatchEvent(new Event('fc-auth-state-changed'));
  return user;
}

let gsiLoadPromise: Promise<void> | null = null;

/**
 * Lazily injects the Google Identity Services script only when authentication is triggered.
 */
export function ensureGoogleGsiLoaded(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  // @ts-expect-error Google Identity Services global
  if (window.google?.accounts?.id) return Promise.resolve();
  if (gsiLoadPromise) return gsiLoadPromise;

  gsiLoadPromise = new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-fc-gsi="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => resolve(), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.dataset.fcGsi = 'true';
    script.onload = () => resolve();
    script.onerror = () => resolve();
    document.head.appendChild(script);
  });
  return gsiLoadPromise;
}

/**
 * Initiates Google OAuth login via Google Identity Services One Tap prompt.
 */
export async function signInWithGoogle() {
  if (typeof window === 'undefined') return;
  await ensureGoogleGsiLoaded();
  // @ts-expect-error Google Identity Services global
  if (window.google?.accounts?.id?.prompt) {
    // @ts-expect-error Google Identity Services global
    window.google.accounts.id.prompt((notification: {
      isNotDisplayed?: () => boolean;
      getNotDisplayedReason?: () => string;
      isSkippedMoment?: () => boolean;
      getSkippedReason?: () => string;
    }) => {
      if (notification?.isNotDisplayed?.()) {
        console.warn('Google One Tap not displayed:', notification.getNotDisplayedReason?.());
      } else if (notification?.isSkippedMoment?.()) {
        console.warn('Google One Tap skipped:', notification.getSkippedReason?.());
      }
    });
  }
}

/**
 * Signs out current user and resets session + PRO cache.
 */
export async function signOutUser() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(SESSION_TOKEN_KEY);
  setProUser(false);
  window.dispatchEvent(new Event('fc-auth-state-changed'));
}

/**
 * Returns the persisted authenticated user metadata if present.
 */
export async function getCurrentUser(): Promise<AuthUser | null> {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

/**
 * Verifies user premium entitlement against Go API Gateway `/v1/me/entitlement`
 * and optional RevenueCat Web SDK without exposing browser write credentials.
 */
async function checkGatewayPremium(): Promise<boolean | null> {
  const sessionToken = localStorage.getItem(SESSION_TOKEN_KEY);
  if (!sessionToken) return null;
  try {
    return Boolean((await fetchEntitlementStatus(sessionToken)).is_premium);
  } catch (err) {
    console.warn('Gateway entitlement check failed:', err);
    return null;
  }
}

async function checkRevenueCatPremium(userId: string): Promise<boolean | null> {
  try {
    const { getRevenueCatClient } = await import('./revenuecat');
    const rcClient = await getRevenueCatClient(userId);
    if (!rcClient) return null;
    const customerInfo = await rcClient.getCustomerInfo();
    return Object.keys(customerInfo.entitlements.active).length > 0;
  } catch (err) {
    console.warn('RevenueCat Web SDK check failed:', err);
    return null;
  }
}

export async function syncUserPremiumStatus(customUser?: AuthUser | null): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const user = customUser !== undefined ? customUser : await getCurrentUser();
  if (!user) return isProUser();
  const [gatewayPremium, rcVerified] = await Promise.all([checkGatewayPremium(), checkRevenueCatPremium(user.id)]);
  const finalPremium = gatewayPremium !== null || rcVerified !== null
    ? Boolean(gatewayPremium || rcVerified)
    : Boolean(user.is_premium);
  if (finalPremium !== user.is_premium) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...user, is_premium: finalPremium }));
    } catch { /* ignore storage quota errors */ }
  }
  setProUser(finalPremium);
  return finalPremium;
}
