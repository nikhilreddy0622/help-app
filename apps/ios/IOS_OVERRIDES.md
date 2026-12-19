# iPhone app: files that differ from apps/mobile

When copying changes from `apps/mobile`, keep these iOS versions (App Store rules):

- `components/AppleButton.tsx`, `lib/apple.ts`: Sign in with Apple (required when Google sign-in is offered).
- `lib/google.ts`, `lib/push.ts`, `lib/legal.ts`: iOS client id, Expo push on iOS, no refund policy.
- `lib/razorpay.ts`, `components/identity/PayPlan.tsx`, `components/onboarding/steps2.tsx` (StepPlan):
  no payments in the app (rule 3.1.1).
- No prices or "pay to go live" prompts: `app/(customer)/register.tsx`, `components/onboarding/QuickListing.tsx`,
  `app/subscription.tsx`, `components/SubscriptionBanner.tsx`, `lib/faq.ts`.
- `app/auth/welcome.tsx`, `app/account/linked.tsx`: Apple first, Google only when configured.
- `app.json`, `app.config.js`, `eas.json`, `package.json`: iOS-only config. Updates use runtime `ios-1`
  and channel `production-ios`, so Android updates never reach iPhones.

## Before the first App Store build
1. Apple Developer account (paid), then create the app in App Store Connect with bundle id `com.helpbharath.app`.
2. Put the App Store Connect app id and Team id in `eas.json` (submit.production.ios).
3. Optional Google sign-in: set `GOOGLE_IOS_URL_SCHEME` as an EAS env var.
4. Build: `eas build -p ios --profile production`, then `eas submit -p ios`.
5. Review notes: reviewers can sign in with Apple. Mention that plans are not sold in the app.
