# Google Play Billing & RevenueCat Sandbox Playbook

## Overview
While **Tier 1 (`AndroidBillingManagerTest`)** and **Tier 2 (`PaywallBillingUiTest`)** verify 100% of our production `AndroidBillingManager` Kotlin logic and Paywall Compose UI on the JVM, the **Google Play Billing system sheet** runs in an external Play Store process. This playbook verifies real Play Billing purchases end-to-end before every production release.

---

## 1. Prerequisites (Google Play Console)
1. Open **Google Play Console** -> **Setup** -> **License testing**.
2. Add your physical device's Google account under **License testers** and set **License response** = `RESPOND_NORMALLY`.
3. Deploy an **Internal Testing** build:
   ```powershell
   ./core-go/bin/fc-deploy --internal
   ```
4. Opt in using the Internal Testing link on the test device and install from Google Play (not sideloaded unsigned APKs).

---

## 2. Mandatory 4-Card Play Sandbox Execution Matrix

| # | Google Play Test Payment Method | Expected App & RevenueCat Behavior | Expected `PremiumFunnelDeck` Events |
|---|---|---|---|
| 1 | **Test card, always approves** | Purchase dialog completes -> `AndroidBillingManager.isPremium == true` immediately -> Ads disappear across Highlights, Fixtures, Standings, Shorts -> `"Premium Active"` shown in Paywall | `paywall_view` -> `paywall_offerings_loaded` -> `purchase_attempted` -> `purchase_completed` |
| 2 | **Test card, always declines** | Purchase dialog shows payment declined -> App remains non-premium -> Error banner emitted cleanly -> `isLoading == false` | `paywall_view` -> `purchase_attempted` -> `purchase_failed` (`error_code` populated) |
| 3 | **User taps Back / cancels sheet** | Sheet dismisses -> App displays `"Purchase was cancelled."` without error crash -> `isLoading == false` | `purchase_attempted` -> `purchase_cancelled` |
| 4 | **Slow test card, approves/declines after a few minutes** | Tests `PAYMENT_PENDING` state and subsequent `Purchases.sharedInstance.syncPurchases` / `updatedCustomerInfoListener` recovery | `purchase_attempted` -> `purchase_failed` (pending) -> subsequent entitlement unlock on restore/restart |
| 5 | **Restore Purchases (Fresh Install / Re-install)** | Install fresh on device without signing in -> Open Paywall -> Tap **Restore Purchases** -> Entitlement restores directly from Play Store | `restore_attempted` -> `restore_result (restored=true)` |

---

## 3. Production Drop-Off Audit Checklist (Zero-Conversion Diagnosis)
When monitoring **Web Telemetry Hub -> Analytics -> Premium Funnel**:
1. Compare **`paywall_offerings_loaded`** vs **`paywall_offerings_failed`**:
   - If `NOT_CONFIGURED` appears: check `BuildConfig.REVENUECAT_API_KEY` injection in `androidApp/build.gradle.kts`.
   - If `NETWORK_ERROR` / `BILLING_UNAVAILABLE` appears: device lacks Play Services or Play Store billing connectivity.
2. Compare **`paywall_view`** vs **`purchase_attempted`**:
   - Confirms Upgrade CTA visibility (`>= 48.dp`) and removal of Sign-In gate worked.
3. Verify in **RevenueCat Dashboard -> Sandbox Toggle (ON)**:
   - Confirm test purchases appear under **Transactions** with product ID `remove_ads_lifetime` and active entitlement `remove_ads`.
