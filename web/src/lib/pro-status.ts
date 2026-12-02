export const PADDLE_PAYWALL_URL =
  process.env.NEXT_PUBLIC_PADDLE_PAYWALL_URL ||
  'https://pay.rev.cat/xqjyyzswjrhwsqp';

export function isProUser(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem('fc-is-pro') === 'true';
  } catch {
    return false;
  }
}

export function setProUser(isPro: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem('fc-is-pro', String(isPro));
  } catch {
    // Ignore storage restriction errors
  }
  window.dispatchEvent(new Event('fc-pro-status-changed'));
}
