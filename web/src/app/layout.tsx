import React from 'react';
import type { Metadata } from 'next';
import { Bebas_Neue, Space_Grotesk, Inter } from 'next/font/google';
import AppShell from '@/components/layout/AppShell';
import { SITE_URL } from '@/lib/site-config';
import './globals.css';

const bebasNeue = Bebas_Neue({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-bebas',
  display: 'swap',
});

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-space',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Football Highlights & Clips - Match Reports, Highlights, Live Scores & Tables',
  description:
    'Independent fan-run hub for football match reports, official match highlights, live scores, fixtures, and standings across major leagues.',
  keywords: [
    'football highlights',
    'soccer clips',
    'match reports',
    'match recaps',
    'Premier League',
    'Champions League',
    'La Liga',
    'Serie A',
    'Bundesliga',
  ],
  metadataBase: new URL(SITE_URL),
  manifest: '/manifest.json',
  openGraph: {
    title: 'Football Highlights & Clips - Match Reports & Highlights',
    description: 'Honest fan-written football match reports, official match highlights, live scores, and league tables.',
    url: SITE_URL,
    siteName: 'Football Highlights & Clips',
    type: 'website',
  },
  icons: {
    icon: '/favicon.png',
    shortcut: '/favicon-32x32.png',
    apple: '/apple-touch-icon.png',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

const CONSENT_BOOTSTRAP_SCRIPT = `(function(){try{window.dataLayer=window.dataLayer||[];window.gtag=window.gtag||function(){window.dataLayer.push(arguments);};var accepted=localStorage.getItem('fc-cookie-consent-v1')==='accepted';var st=accepted?'granted':'denied';window.gtag('consent','default',{ad_storage:st,ad_user_data:st,ad_personalization:st,analytics_storage:st,wait_for_update:500});window.adsbygoogle=window.adsbygoogle||[];window.adsbygoogle.requestNonPersonalizedAds=accepted?0:1;}catch(e){window.dataLayer=window.dataLayer||[];window.gtag=window.gtag||function(){window.dataLayer.push(arguments);};window.gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',wait_for_update:500});window.adsbygoogle=window.adsbygoogle||[];window.adsbygoogle.requestNonPersonalizedAds=1;}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`dark ${bebasNeue.variable} ${spaceGrotesk.variable} ${inter.variable}`}>
      <head>
        {/* Official Native Google Play Smart App Banner & Android App Link */}
        <meta name="google-play-app" content="app-id=com.dirzaaulia.footballclips" />
        <link rel="alternate" href="android-app://com.dirzaaulia.footballclips/https/dirzaaulia.com" />
        {/* Official Google AdSense Account Verification */}
        <meta name="google-adsense-account" content="ca-pub-6717632447198427" />
        {/* Google Consent Mode v2 Synchronous Default-Denied Bootstrap */}
        <script dangerouslySetInnerHTML={{ __html: CONSENT_BOOTSTRAP_SCRIPT }} />
        {/* Official Google AdSense Tag (static head tag for crawler visibility) */}
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6717632447198427"
          crossOrigin="anonymous"
        />
      </head>
      <body className="min-h-screen bg-[#0A0A0C] text-[#E3E2E6] font-body-ott antialiased selection:bg-[#DFFF00]/30 selection:text-white">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
