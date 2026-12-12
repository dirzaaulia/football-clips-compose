'use client';

import { isProUser, setProUser, PADDLE_PAYWALL_URL } from './pro-status';

export { isProUser, setProUser, PADDLE_PAYWALL_URL };

export const REVENUECAT_API_KEY =
  process.env.NEXT_PUBLIC_REVENUECAT_WEB_API_KEY ||
  process.env.NEXT_PUBLIC_REVENUECAT_API_KEY ||
  '';

export function isTrustedCheckoutOrigin(origin: string): boolean {
  try {
    const host = new URL(origin).hostname.toLowerCase();
    return (
      host === 'pay.rev.cat' ||
      host.endsWith('.rev.cat') ||
      host === 'paddle.com' ||
      host.endsWith('.paddle.com')
    );
  } catch {
    return false;
  }
}

function getOrCreateAnonymousUserId(): string {
  if (typeof window === 'undefined') return 'web_anonymous';
  let uid = localStorage.getItem('fc-revenuecat-uid');
  if (!uid) {
    uid = 'fc_web_' + Math.random().toString(36).substring(2, 12) + Date.now().toString(36);
    localStorage.setItem('fc-revenuecat-uid', uid);
  }
  return uid;
}

export async function getRevenueCatClient(userId?: string) {
  if (typeof window === 'undefined' || !REVENUECAT_API_KEY) return null;
  try {
    const { Purchases } = await import('@revenuecat/purchases-js');
    if (Purchases.isConfigured()) {
      const instance = Purchases.getSharedInstance();
      if (userId && instance.getAppUserId() !== userId) {
        await instance.changeUser(userId);
      }
      return instance;
    }
    return Purchases.configure(REVENUECAT_API_KEY, userId || getOrCreateAnonymousUserId());
  } catch (error) {
    console.warn('RevenueCat SDK init warning:', error);
    return null;
  }
}

export function openPaddleCheckout(userId: string, onCompleted?: () => void) {
  if (typeof window === 'undefined' || !userId) return;
  const checkoutUrl = `${PADDLE_PAYWALL_URL}/${userId}`;
  const popup = window.open(checkoutUrl, 'PaddleCheckout', 'width=600,height=750,scrollbars=yes');
  let cleanedUp = false;
  let pollTimer: ReturnType<typeof setInterval> | null = null;
  let expireTimer: ReturnType<typeof setTimeout> | null = null;

  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    if (pollTimer) clearInterval(pollTimer);
    if (expireTimer) clearTimeout(expireTimer);
    window.removeEventListener('focus', handleFocus);
    window.removeEventListener('message', handleMessage);
  };

  const triggerSync = async () => {
    cleanup();
    await restorePurchases(userId);
    onCompleted?.();
  };

  const handleFocus = () => {
    void triggerSync();
  };

  const handleMessage = (event: MessageEvent) => {
    if (!isTrustedCheckoutOrigin(event.origin)) return;
    const data = event.data as Record<string, unknown> | null;
    if (
      data?.type === 'checkout-completed' ||
      data?.event === 'checkout.completed' ||
      data?.status === 'completed' ||
      Boolean(data?.success)
    ) {
      if (popup && !popup.closed) popup.close();
      void triggerSync();
    }
  };

  if (popup) {
    pollTimer = setInterval(() => {
      try {
        if (popup.closed) void triggerSync();
      } catch {
        // Cross-origin frame access ignored
      }
    }, 1200);
  }

  window.addEventListener('focus', handleFocus, { once: true });
  window.addEventListener('message', handleMessage);
  expireTimer = setTimeout(cleanup, 600_000);

  if (!popup || popup.closed || typeof popup.closed === 'undefined') {
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(checkoutUrl);
  }
}

export async function restorePurchases(userId?: string): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    const client = await getRevenueCatClient(userId);
    if (client) {
      const customerInfo = await client.getCustomerInfo();
      const hasActive = Object.keys(customerInfo.entitlements.active).length > 0;
      setProUser(hasActive);
      return hasActive;
    }
  } catch (err) {
    console.error('Error restoring purchases:', err);
  }
  return isProUser();
}
