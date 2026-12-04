export type NotificationTopicKey = 'notif_hl' | 'notif_ko' | 'notif_goals' | 'notif_ft';

export interface NotificationPrefsMap {
  notif_hl: boolean;
  notif_ko: boolean;
  notif_goals: boolean;
  notif_ft: boolean;
}

const PREFS_EVENT = 'fc-notif-prefs-changed';
const IDB_NAME = 'fc-prefs-db';
const IDB_STORE = 'prefs';
const IDB_KEY = 'notif_prefs';

export function readNotificationPrefs(): NotificationPrefsMap {
  if (typeof window === 'undefined') {
    return { notif_hl: true, notif_ko: true, notif_goals: true, notif_ft: true };
  }
  return {
    notif_hl: localStorage.getItem('notif_hl') !== 'false',
    notif_ko: localStorage.getItem('notif_ko') !== 'false',
    notif_goals: localStorage.getItem('notif_goals') !== 'false',
    notif_ft: localStorage.getItem('notif_ft') !== 'false',
  };
}

function writePrefsToIndexedDB(prefs: NotificationPrefsMap) {
  if (typeof window === 'undefined' || !('indexedDB' in window)) return;
  try {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) {
        req.result.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => {
      try {
        const tx = req.result.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(prefs, IDB_KEY);
      } catch {}
    };
  } catch {}
}

export function setNotificationPref(key: NotificationTopicKey, enabled: boolean): NotificationPrefsMap {
  if (typeof window !== 'undefined') {
    localStorage.setItem(key, String(enabled));
    const updated = readNotificationPrefs();
    writePrefsToIndexedDB(updated);
    window.dispatchEvent(new Event(PREFS_EVENT));
    return updated;
  }
  return { notif_hl: true, notif_ko: true, notif_goals: true, notif_ft: true };
}

export function subscribeNotificationPrefs(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(PREFS_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(PREFS_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

export function isNotificationEventAllowed(eventType?: string): boolean {
  const prefs = readNotificationPrefs();
  switch ((eventType || '').toLowerCase()) {
    case 'highlight':
    case 'highlight_ready':
      return prefs.notif_hl;
    case 'kickoff':
    case 'upcoming':
      return prefs.notif_ko;
    case 'score':
      return prefs.notif_goals;
    case 'fulltime':
      return prefs.notif_ft;
    default:
      return true;
  }
}
