import React from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Contact Us | Football Highlights & Clips',
  description:
    'Contact Football Highlights & Clips for editorial corrections, highlight link reports, sponsorship inquiries, and licensing support.',
  alternates: {
    canonical: '/contact',
  },
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
