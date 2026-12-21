import React from 'react';
import type { Metadata } from 'next';
import { StandingsEditorialGuide } from '@/components/common/CorePageEditorialGuides';

export const metadata: Metadata = {
  title: 'European League Standings, UCL 36-Team Table & Brackets | Football Highlights & Clips',
  description:
    'Live league tables, UEFA Champions League 36-team League Phase standings, knockout brackets, and form analytics for Europe top divisions.',
  alternates: {
    canonical: '/standings',
  },
  robots: {
    index: false,
    follow: true,
  },
};

export default function StandingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <StandingsEditorialGuide />
    </>
  );
}
