import React from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Club Kits & Merchandise Directory | Football Highlights & Clips',
  description: 'Official club jerseys and football merchandise directory.',
  robots: {
    index: false,
    follow: true,
  },
};

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
