import React from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Match Centre Lookup | Football Highlights & Clips',
  description: 'Match Centre live viewer for verified highlights and statistics.',
  robots: {
    index: false,
    follow: true,
  },
};

export default function MatchIndexLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
