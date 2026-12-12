import { initializeApp, getApps } from 'firebase/app';
import { getMessaging, getToken, onMessage, Messaging } from 'firebase/messaging';
import { deleteClubFollow, postClubFollow } from '@/lib/api-gateway';
import { getWebDeviceId } from '@/lib/telemetry/device-sync';
import { isNotificationEventAllowed } from './notificationPrefs';
import { SITE_SHORT_NAME } from '@/lib/site-config';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || undefined,
  projectId: 'highlightdata',
  messagingSenderId: '768846387082',
  appId: '1:768846387082:web:71d9d9361a0b3c66099b22',
};

function getFirebaseMessaging(): Messaging | null {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    !('serviceWorker' in navigator) ||
    !firebaseConfig.apiKey
  ) {
    return null;
  }
  const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
  try {
    return getMessaging(app);
  } catch {
    return null;
  }
}

export async function requestWebNotificationPermission(): Promise<{
  granted: boolean;
  token: string | null;
  status: NotificationPermission;
}> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { granted: false, token: null, status: 'denied' };
  }

  const currentPermission = Notification.permission;
  if (currentPermission === 'denied') {
    return { granted: false, token: null, status: 'denied' };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return { granted: false, token: null, status: permission };
  }

  try {
    const messaging = getFirebaseMessaging();
    if (!messaging) {
      return { granted: true, token: null, status: 'granted' };
    }

    const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
    const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY || undefined;
    const token = await getToken(messaging, {
      serviceWorkerRegistration: registration,
      ...(vapidKey ? { vapidKey } : {}),
    });
    if (token) {
      localStorage.setItem('fc_fcm_web_token', token);
    }
    return { granted: true, token, status: 'granted' };
  } catch (err) {
    console.warn('[FCM Web] Failed to acquire token:', err);
    return { granted: true, token: null, status: 'granted' };
  }
}

export function getStoredWebPushToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('fc_fcm_web_token');
}

export async function syncWebPushSubscription(
  token: string,
  clubIds: (string | number)[],
  action: 'subscribe' | 'unsubscribe' = 'subscribe',
): Promise<boolean> {
  if (!token || clubIds.length === 0) return false;
  const deviceId = getWebDeviceId();
  const numericClubIds = clubIds
    .map((id) => Number(id))
    .filter((id) => Number.isInteger(id) && id > 0);
  if (numericClubIds.length === 0) return false;

  try {
    await Promise.all(
      numericClubIds.map((clubId) =>
        action === 'unsubscribe'
          ? deleteClubFollow(deviceId, clubId)
          : postClubFollow({
              device_id: deviceId,
              club_id: clubId,
              platform: 'web',
              app_version: '3.0.1',
              fcm_token: token,
            }),
      ),
    );
    return true;
  } catch (err) {
    console.warn('[FCM Web] Failed to sync subscription with gateway:', err);
    return false;
  }
}

export function setupForegroundMessageListener(
  onNotification: (payload: { title: string; body: string; url?: string }) => void,
) {
  const messaging = getFirebaseMessaging();
  if (!messaging) return () => {};
  return onMessage(messaging, (payload) => {
    if (!isNotificationEventAllowed(payload.data?.event_type)) {
      return;
    }
    const title = payload.notification?.title || payload.data?.title || `${SITE_SHORT_NAME} Match Alert`;
    const body = payload.notification?.body || payload.data?.body || '';
    const url = payload.fcmOptions?.link || payload.data?.url;
    onNotification({ title, body, url });
  });
}
