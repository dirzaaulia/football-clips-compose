import React from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'App Settings | Football Highlights & Clips',
  description: 'Manage your spoiler-free preferences, favorite clubs, notifications, and playback settings.',
  robots: {
    index: false,
    follow: true,
  },
};

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
