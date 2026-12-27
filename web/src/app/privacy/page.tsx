import React from 'react';
import Link from 'next/link';
import { Tv, Megaphone, CreditCard, ShieldCheck, ShoppingBag } from 'lucide-react';

export const metadata = {
  title: 'Privacy Policy - Football Highlights & Clips',
  description: 'Privacy Policy for Football Highlights & Clips (FC).',
  alternates: {
    canonical: '/privacy',
  },
};

export default function PrivacyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 text-zinc-300 space-y-8">
      <header className="border-b border-zinc-800 pb-6 space-y-2">
        <span className="inline-block px-2.5 py-1 rounded-full text-xs font-semibold bg-sky-500/10 text-sky-400">
          Legal Document
        </span>
        <h1 className="text-3xl font-black text-white tracking-tight">Privacy Policy</h1>
        <p className="text-xs text-zinc-400">
          Last updated: December 27, 2026 • Effective date: December 27, 2026
        </p>
      </header>

      <section className="space-y-4 text-sm leading-relaxed">
        <p>
          Welcome to <strong className="text-white">Football Highlights &amp; Clips</strong> (also referred to as{' '}
          <strong className="text-white">FC</strong>, &quot;we&quot;, &quot;our&quot;, or &quot;us&quot;),
          developed by <strong className="text-white">Dirza Aulia</strong>. Football Highlights &amp; Clips is available across Android and Web platforms (
          <a href="https://dirzaaulia.com" className="text-sky-400 underline underline-offset-2 hover:text-white">
            dirzaaulia.com
          </a>
          ) to provide football video highlights, match scores, and schedules.
        </p>
        <p>
          We respect your privacy and are committed to protecting your personal data. This Privacy Policy explains how our service collects, uses, and safeguards information when you use our application.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-white border-l-2 border-sky-400 pl-3">
          1. Information We Collect
        </h2>
        <p className="text-sm leading-relaxed">
          We aim to collect the absolute minimum amount of data required to deliver a seamless experience across your devices:
        </p>
        <ul className="list-disc list-inside space-y-2 text-sm pl-2">
          <li>
            <strong className="text-white">Account &amp; Sign-In Data:</strong> If you choose to sign in with Google (via Google Credential Manager or Google Sign-In), we receive basic public profile information (such as your email address, display name, and unique user ID) provided by Google. This data is handled securely via <strong className="text-white">Direct Google Sign-In</strong> on our cloud servers. Signing in is strictly used to link and sync your lifetime or active Premium (&quot;Remove Ads&quot;) purchase across multiple devices.
          </li>
          <li>
            <strong className="text-white">Purchase Data:</strong> When you purchase &quot;Remove Ads&quot; via Google Play Billing or our Web platform, transaction and receipt validation data are processed securely via <strong className="text-white">RevenueCat</strong>. We do not store or process your credit card or financial details directly.
          </li>
          <li>
            <strong className="text-white">Device &amp; Usage Data:</strong> When running the app, basic non-personally identifiable diagnostic data (such as OS version, device model, and crash logs) may be gathered via <strong className="text-white">Firebase Crashlytics &amp; Analytics</strong> to help us troubleshoot errors and improve performance.
          </li>
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-bold text-white border-l-2 border-sky-400 pl-3">
          2. Third-Party Services &amp; Integrations
        </h2>
        <p className="text-sm leading-relaxed">
          Our application integrates with reputable third-party service providers who may collect information used to identify your device:
        </p>

        <div className="grid gap-4">
          <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2">
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <Tv className="w-4 h-4 text-[#7098F8] shrink-0" /> YouTube API Services
            </h3>
            <p className="text-sm leading-relaxed">
              Football Highlights &amp; Clips uses <strong className="text-white">YouTube API Services</strong> to display official match highlights and video recaps from verified broadcaster and club channels. By using Football Highlights &amp; Clips, you agree to be bound by the{' '}
              <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer" className="text-sky-400 underline underline-offset-2 hover:text-white">
                YouTube Terms of Service
              </a>.
            </p>
            <p className="text-sm leading-relaxed">
              Please refer to the{' '}
              <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="text-sky-400 underline underline-offset-2 hover:text-white">
                Google Privacy Policy
              </a>{' '}
              for information on how Google collects, uses, and protects your data.
            </p>
            <p className="text-xs text-zinc-400 leading-relaxed">
              <strong className="text-zinc-200">Data Accessed &amp; Stored:</strong> Our application accesses public YouTube video metadata (such as video IDs, titles, channel titles, publication dates, and durations) via YouTube API Services strictly to match and display official football highlights alongside fixture details. We cache public video metadata on our secure backend database solely for performance optimization and API quota management. We do <em>not</em> download, record, or distribute raw video or audio files, nor do we access, collect, or store private YouTube user data.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-3">
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#DFFF00] shrink-0" /> Advertising (Google AdMob &amp; Google AdSense)
            </h3>
            <p className="text-sm leading-relaxed">
              We display advertisements served by Google AdMob (on our Android mobile application) and Google AdSense (on our website) to provide a free service to supporters:
            </p>
            <ul className="list-disc list-inside space-y-1.5 text-xs text-zinc-300 pl-2">
              <li>
                <strong className="text-white">Third-Party Cookie Usage:</strong> Third-party vendors, including Google, use cookies to serve ads based on a user&apos;s prior visits to this website or other websites on the Internet.
              </li>
              <li>
                <strong className="text-white">Personalized Advertising:</strong> Google&apos;s use of advertising cookies enables it and its partners to serve personalized ads to users based on their visits to our site and/or other sites across the World Wide Web.
              </li>
              <li>
                <strong className="text-white">Personalized vs. Non-Personalized Ads (Consent Mode):</strong> By default, visitors receive non-personalized ads based on contextual page topics until they grant advertising consent via our Cookie Settings control. You may update or revoke your consent preference at any time using the Cookie Settings link in the website footer.
              </li>
              <li>
                <strong className="text-white">How Google Uses Data:</strong> Learn more about how Google processes information from sites and apps that use its advertising and analytics services at{' '}
                <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer" className="text-sky-400 underline underline-offset-2 hover:text-white">
                  policies.google.com/technologies/partner-sites
                </a>.
              </li>
              <li>
                <strong className="text-white">Web Analytics (Google Analytics 4):</strong> When analytics consent is granted, we use Google Analytics 4 and privacy-friendly web vitals metrics to understand aggregate page traffic, device types, and loading speed. Advertising cookies may be set under Google/DoubleClick domains (such as <code>doubleclick.net</code>) only as permitted by your consent choice.
              </li>
              <li>
                <strong className="text-white">EEA, UK, Switzerland &amp; California Rights:</strong> Visitors in the European Economic Area, United Kingdom, and Switzerland are presented with consent options in accordance with GDPR and Google&apos;s EU User Consent Policy; legal basis for optional personalized advertising and analytics cookies is explicit consent, which you can withdraw anytime via Cookie Settings. California residents may opt out of personalized advertising sharing under CCPA/CPRA via Google Ads Settings or our Cookie Settings control.
              </li>
              <li>
                <strong className="text-white">Opt-Out Mechanisms:</strong> Users may opt out of personalized advertising by visiting{' '}
                <a href="https://adssettings.google.com" target="_blank" rel="noopener noreferrer" className="text-sky-400 underline underline-offset-2 hover:text-white">
                  Google Ads Settings
                </a>
                . Alternatively, users can opt out of third-party vendors&apos; use of cookies for personalized advertising by visiting{' '}
                <a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener noreferrer" className="text-sky-400 underline underline-offset-2 hover:text-white">
                  www.aboutads.info
                </a>{' '}
                or the Network Advertising Initiative at{' '}
                <a href="https://optout.networkadvertising.org/" target="_blank" rel="noopener noreferrer" className="text-sky-400 underline underline-offset-2 hover:text-white">
                  optout.networkadvertising.org
                </a>.
              </li>
            </ul>
          </div>

          <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2">
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-emerald-400 shrink-0" /> In-App Purchases (RevenueCat &amp; Google Play)
            </h3>
            <p className="text-sm leading-relaxed">
              We use RevenueCat to manage entitlements and validate receipts for digital purchases. For more information, consult{' '}
              <a href="https://www.revenuecat.com/privacy" target="_blank" rel="noopener noreferrer" className="text-sky-400 underline underline-offset-2 hover:text-white">
                RevenueCat&apos;s Privacy Policy
              </a>.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2">
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#38BDF8] shrink-0" /> Backend Infrastructure &amp; Datastore
            </h3>
            <p className="text-sm leading-relaxed">
              Match statistics, editorial content, and user preferences are securely managed on dedicated cloud servers. All data exchanges are encrypted in transit using industry-standard TLS 1.3 / HTTPS.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2">
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-amber-400 shrink-0" /> Affiliate Programs (Amazon Associates &amp; Shopee Affiliate)
            </h3>
            <p className="text-sm leading-relaxed">
              Football Highlights &amp; Clips participates in the <strong className="text-white">Amazon Services LLC Associates Program</strong> and the <strong className="text-white">Shopee Affiliate Program</strong>, affiliate advertising programs designed to earn referral commissions from qualifying merchandise purchases at no additional cost to you.
            </p>
            <p className="text-sm leading-relaxed">
              Where affiliate links appear, they are clearly disclosed and have zero influence on our match coverage or editorial content. You can disable merchandise recommendations at any time in Settings.
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-white border-l-2 border-sky-400 pl-3">
          3. How We Use Your Information
        </h2>
        <p className="text-sm leading-relaxed">The information we collect is strictly used to:</p>
        <ul className="list-disc list-inside space-y-1.5 text-sm pl-2">
          <li>Provide and maintain the core features of Football Highlights &amp; Clips (FC).</li>
          <li>Verify, restore, and synchronize your Premium (&quot;Remove Ads&quot;) status across devices.</li>
          <li>Monitor stability, diagnose bugs, and resolve application crashes.</li>
          <li>Serve relevant advertisements to non-premium users in accordance with Google&apos;s advertising policies.</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-white border-l-2 border-sky-400 pl-3">
          4. Data Retention &amp; Deletion Rights
        </h2>
        <p className="text-sm leading-relaxed">
          We retain your account identifier only for as long as needed to maintain your purchase entitlements. You have the right to request the deletion of your account and associated profile data at any time.
        </p>
        <p className="text-sm leading-relaxed">
          To request data deletion, please contact us at{' '}
          <a href="mailto:hello@dirzaaulia.com" className="text-sky-400 underline underline-offset-2 hover:text-white">
            hello@dirzaaulia.com
          </a>. Upon receiving your request, your account data will be permanently removed from our databases within 30 days.
        </p>
        <p className="text-sm leading-relaxed">
          <strong className="text-white">Revocation of Google / YouTube Permissions:</strong> In addition to our data deletion procedure, users can view, manage, and revoke this application&apos;s access or permissions at any time via the Google Security Settings page at{' '}
          <a href="https://security.google.com/settings/security/permissions" target="_blank" rel="noopener noreferrer" className="text-sky-400 underline underline-offset-2 hover:text-white">
            https://security.google.com/settings/security/permissions
          </a>.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-white border-l-2 border-sky-400 pl-3">
          5. Children&apos;s Privacy
        </h2>
        <p className="text-sm leading-relaxed">
          Football Highlights &amp; Clips is not targeted at children under the age of 13. We do not knowingly collect personal identifiable information from children under 13. If you believe that a child has provided us with personal data, please contact us immediately so we can take appropriate action.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-white border-l-2 border-sky-400 pl-3">
          6. Changes to This Privacy Policy
        </h2>
        <p className="text-sm leading-relaxed">
          We may update our Privacy Policy from time to time. Any changes will be posted on this page with an updated &quot;Last updated&quot; date. We encourage you to review this page periodically.
        </p>
      </section>

      <PrivacyContactSection />
    </div>
  );
}

function PrivacyContactSection() {
  return (
    <section className="space-y-3 border-t border-zinc-800 pt-6">
      <h2 className="text-lg font-bold text-white">7. Contact Us</h2>
      <p className="text-sm leading-relaxed">
        If you have questions or suggestions regarding this Privacy Policy, feel free to contact us:
      </p>
      <ul className="list-none space-y-1 text-sm text-zinc-300">
        <li><span className="font-semibold text-white">Developer:</span> Dirza Aulia</li>
        <li>
          <span className="font-semibold text-white">Email:</span>{' '}
          <a href="mailto:hello@dirzaaulia.com" className="text-sky-400 underline underline-offset-2 hover:text-white">
            hello@dirzaaulia.com
          </a>
        </li>
        <li>
          <span className="font-semibold text-white">Website:</span>{' '}
          <Link href="/" className="text-sky-400 underline underline-offset-2 hover:text-white">
            dirzaaulia.com
          </Link>
        </li>
      </ul>
    </section>
  );
}
