import React from 'react';
import type { Metadata } from 'next';
import { FixturesEditorialGuide } from '@/components/common/CorePageEditorialGuides';

export const metadata: Metadata = {
  title: 'Football Fixtures, Live Scores & Matchday Schedules | Football Highlights & Clips',
  description:
    'Complete football fixture schedules, live score updates, kickoff times calibrated to your timezone, and tactical matchday coverage.',
  alternates: {
    canonical: '/fixtures',
  },
  robots: {
    index: false,
    follow: true,
  },
};

export default function FixturesLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <FixturesEditorialGuide />
    </>
  );
}
