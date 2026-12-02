/**
 * Dual-stream analytics tracker for Web (consent-gated):
 * 1. Dispatches to Google Analytics (gtag) if loaded in browser and user consented
 * 2. Routes anonymized events to Go API Gateway (/v1/analytics/events & /v1/crashes)
 */
import { postAnalyticsEvent, postCrashReport } from './api-gateway';

export interface AnalyticsEventParams {
  eventName: string;
  userId?: string | null;
  properties?: Record<string, unknown>;
}

const CONSENT_STORAGE_KEY = 'fc-cookie-consent-v1';

interface WindowWithGtag extends Window {
  gtag?: (cmd: string, event: string, params: Record<string, unknown>) => void;
}

export function hasAnalyticsConsent(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(CONSENT_STORAGE_KEY) === 'accepted';
  } catch {
    return false;
  }
}

function getOrCreateDeviceId(): string {
  if (typeof window === 'undefined') return 'web-ssr';
  let deviceId = localStorage.getItem('fc_device_id');
  if (!deviceId) {
    deviceId = `web-${Math.random().toString(36).substring(2, 11)}-${Date.now().toString(36)}`;
    localStorage.setItem('fc_device_id', deviceId);
  }
  return deviceId;
}

function getOrCreateSessionId(): string {
  if (typeof window === 'undefined') return 'session-ssr';
  let sessionId = sessionStorage.getItem('fc_session_id');
  if (!sessionId) {
    sessionId = `sess-${Math.random().toString(36).substring(2, 9)}-${Date.now().toString(36)}`;
    sessionStorage.setItem('fc_session_id', sessionId);
  }
  return sessionId;
}

export async function trackEvent(
  eventName: string,
  properties: Record<string, unknown> = {},
  userId?: string | null,
): Promise<void> {
  if (typeof window === 'undefined' || !hasAnalyticsConsent()) return;

  const deviceId = getOrCreateDeviceId();
  const sessionId = getOrCreateSessionId();
  const w = window as WindowWithGtag;

  if (typeof w.gtag === 'function') {
    try {
      w.gtag('event', eventName, {
        ...properties,
        session_id: sessionId,
        device_id: deviceId,
        user_id: userId || undefined,
      });
    } catch {
      // Ignore gtag errors
    }
  }

  try {
    let deviceName: string | undefined;
    try {
      const { getClientDeviceName } = await import('@/lib/telemetry/device-sync');
      deviceName = getClientDeviceName();
    } catch {
      // Ignore client detection error
    }

    await postAnalyticsEvent({
      event_name: eventName,
      user_id: userId || null,
      device_id: deviceId,
      platform: 'web',
      payload: {
        ...properties,
        session_id: sessionId,
        device_name: deviceName,
      },
    });
  } catch {
    // Analytics failure must never disrupt UX
  }
}

export function trackScreenView(screenName: string, tab?: string) {
  void trackEvent('screen_view', { screen: screenName, tab: tab || 'default' });
}

export function trackMatchClick(matchId: string, matchTitle: string, competitionName?: string) {
  void trackEvent('match_click', {
    match_id: matchId,
    match_title: matchTitle,
    competition: competitionName,
  });
}

export function trackVideoPlay(videoId: string, matchTitle: string, duration?: number) {
  void trackEvent('video_play', {
    video_id: videoId,
    match_title: matchTitle,
    duration,
  });
}

export function trackWatchOnYouTube(videoId: string, matchTitle?: string) {
  void trackEvent('watch_on_youtube', {
    video_id: videoId,
    match_title: matchTitle,
  });
}

export function trackCompetitionFilter(competitionId: string, competitionName: string) {
  void trackEvent('competition_filter', {
    competition_id: competitionId,
    competition_name: competitionName,
  });
}

export function trackClubFavorite(clubId: number | string, clubName: string, action: 'add' | 'remove') {
  void trackEvent('club_favorite', {
    club_id: clubId,
    club_name: clubName,
    action,
  });
}

export function trackTabSwitch(tabName: string) {
  void trackEvent('tab_switch', { tab_name: tabName });
}

export function trackSessionStart() {
  void trackEvent('session_start', {
    app_version: '3.0.1',
    user_agent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
  });
}

export function trackMatchView(matchId: string, homeTeam: string, awayTeam: string) {
  void trackEvent('match_view', { match_id: matchId, home: homeTeam, away: awayTeam });
}

export function trackSignIn(userId?: string | null) {
  void trackEvent('sign_in_success', { signed_in: true }, userId);
}

export function trackSignOut(userId?: string | null) {
  void trackEvent('sign_out', {}, userId);
}

export function trackPaywallView(source: string) {
  void trackEvent('paywall_view', { source });
}

export function trackPurchaseAttempt(productId: string) {
  void trackEvent('purchase_attempted', { product_id: productId });
}

export function trackPurchaseSuccess(productId: string) {
  void trackEvent('purchase_completed', { product_id: productId });
}

export function trackClubFollow(clubName: string, followed: boolean) {
  void trackEvent('favorite_club_toggle', {
    club: clubName,
    action: followed ? 'follow' : 'unfollow',
  });
}

export function trackCheckUpdates() {
  void trackEvent('check_for_updates_clicked', { platform: 'web' });
}

export function trackShortsView(videoId?: string, title?: string) {
  void trackEvent('shorts_view', { video_id: videoId, title });
}

export function trackShortsSwipe(videoId: string, direction: 'next' | 'prev') {
  void trackEvent('shorts_swipe', { video_id: videoId, direction });
}

export function trackSearchQuery(query: string, context: string) {
  void trackEvent('search_query', { query, context });
}

export function trackArticleView(slug: string, title: string) {
  void trackEvent('article_view', { slug, title });
}

export function trackToolsAction(toolName: string, detail?: string) {
  void trackEvent('tools_action', { tool: toolName, detail });
}

export function trackDateFilter(date: string) {
  void trackEvent('date_filter', { date });
}

export function trackAdEvent(
  action: 'ad_impression' | 'ad_clicked' | 'ad_load_failed',
  placement: string,
  detail?: string,
) {
  void trackEvent(action, { placement, detail, format: 'web_adsense' });
}

export function reportWebError(errorName: string, message: string, stack?: string) {
  if (typeof window === 'undefined' || !hasAnalyticsConsent()) return;
  const deviceId = getOrCreateDeviceId();
  void trackEvent('non_fatal_error', { error_name: errorName, message });
  void postCrashReport({
    device_id: deviceId,
    app_version: 'web-3.0.1',
    version_code: 301,
    platform: 'web',
    error_type: errorName,
    error_message: message.slice(0, 500),
    stack_trace: (stack || '').slice(0, 3000),
    device_model: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 80) : 'Web',
    os_version: 'Web',
  }).catch(() => {});
}
