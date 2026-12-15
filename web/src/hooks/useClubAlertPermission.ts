'use client';

import { useState } from 'react';
import { requestWebNotificationPermission, syncWebPushSubscription } from '@/lib/firebase/messaging';

type PermissionState = NotificationPermission | 'unsupported';

function currentPermission(): PermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

/** Web push permission state for club match alerts, including the opt-in prompt. */
export function useClubAlertPermission(favoriteClubs: Set<string>) {
  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false);
  const [isDenied, setIsDenied] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(() => currentPermission() === 'granted');

  const openPrompt = (denied: boolean) => {
    setIsDenied(denied);
    setIsNotificationModalOpen(true);
  };

  const handleNotificationToggle = () => {
    const permission = currentPermission();
    if (permission === 'denied') openPrompt(true);
    else if (permission === 'default') openPrompt(false);
  };

  const handleEnableNotifications = async () => {
    const result = await requestWebNotificationPermission();
    if (result.granted) {
      setNotificationsEnabled(true);
      setIsNotificationModalOpen(false);
      if (result.token && favoriteClubs.size > 0) {
        await syncWebPushSubscription(result.token, Array.from(favoriteClubs), 'subscribe');
      }
    } else if (result.status === 'denied') {
      setIsDenied(true);
    }
  };

  const promptIfUndecided = () => {
    if (!notificationsEnabled && currentPermission() === 'default') openPrompt(false);
  };

  const closePrompt = () => setIsNotificationModalOpen(false);

  return { notificationsEnabled, isNotificationModalOpen, isDenied, handleNotificationToggle, handleEnableNotifications, promptIfUndecided, closePrompt };
}
