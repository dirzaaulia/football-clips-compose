// Football Highlights & Clips Firebase Cloud Messaging Service Worker for Web Push
importScripts('https://www.gstatic.com/firebasejs/11.4.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/11.4.0/firebase-messaging-compat.js');

// Standard Firebase config for highlightdata project
try {
  firebase.initializeApp({
    projectId: 'highlightdata',
    messagingSenderId: '768846387082',
    appId: '1:768846387082:web:71d9d9361a0b3c66099b22',
  });

  const readNotifPrefs = () =>
    new Promise((resolve) => {
      try {
        const req = indexedDB.open('fc-prefs-db', 1);
        req.onerror = () => resolve(null);
        req.onsuccess = () => {
          try {
            if (!req.result.objectStoreNames.contains('prefs')) return resolve(null);
            const tx = req.result.transaction('prefs', 'readonly');
            const getReq = tx.objectStore('prefs').get('notif_prefs');
            getReq.onsuccess = () => resolve(getReq.result || null);
            getReq.onerror = () => resolve(null);
          } catch {
            resolve(null);
          }
        };
      } catch {
        resolve(null);
      }
    });

  const isEventAllowed = (prefs, eventType) => {
    if (!prefs) return true;
    switch ((eventType || '').toLowerCase()) {
      case 'highlight':
      case 'highlight_ready':
        return prefs.notif_hl !== false;
      case 'kickoff':
      case 'upcoming':
        return prefs.notif_ko !== false;
      case 'score':
        return prefs.notif_goals !== false;
      case 'fulltime':
        return prefs.notif_ft !== false;
      default:
        return true;
    }
  };

  const messaging = firebase.messaging();
  messaging.onBackgroundMessage(async (payload) => {
    const prefs = await readNotifPrefs();
    if (!isEventAllowed(prefs, payload.data?.event_type)) {
      return;
    }
    const notificationTitle =
      payload.notification?.title || payload.data?.title || 'Football Highlights & Clips Alert';
    const notificationOptions = {
      body: payload.notification?.body || payload.data?.body || '',
      icon: payload.notification?.icon || '/icons/icon-192.png',
      badge: '/icons/badge-72.png',
      tag: payload.data?.match_id || 'footballclips-alert',
      data: {
        url: payload.data?.url || '/',
      },
    };

    self.registration.showNotification(notificationTitle, notificationOptions);
  });
} catch {
  // Restricted environments without PushManager/Messaging fall back cleanly without breaking SW registration.
}

// Handle notification clicks
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const rawUrl = event.notification.data?.url || '/';
  let fullUrl = `${self.location.origin}/`;
  try {
    const resolved = new URL(rawUrl, self.location.origin);
    if (resolved.origin === self.location.origin) {
      fullUrl = resolved.href;
    }
  } catch {
    fullUrl = `${self.location.origin}/`;
  }

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url === fullUrl && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(fullUrl);
      }
    })
  );
});
