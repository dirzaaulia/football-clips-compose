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

  const messaging = firebase.messaging();
  messaging.onBackgroundMessage((payload) => {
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
