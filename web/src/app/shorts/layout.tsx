import React from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Football Shorts & Highlights Feed | Football Highlights & Clips',
  description: 'Vertical match moments and short-form football highlights feed.',
  robots: {
    index: false,
    follow: true,
  },
};

export default function ShortsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
