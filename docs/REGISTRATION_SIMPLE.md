> **Status 2026-12-17: built.** Owner decisions: Aadhaar number is required (stored as last 4 digits + keyed hash only; DigiLocker/e-KYC later with GST), payments run in demo mode until Razorpay is live. See CHECKLIST 2026-12-17.

# Simple listing: proposal (2026-12-17)

Goal: a worker can list themselves in about a minute, on one screen, without documents.
Status: **proposal, not built.** The 6-step flow from the 2026-12-16 PDF is in the app today.

## What's wrong today
- 6 screens and about 25 questions before going live: gender, currently working, qualification, licence, work setup, tasks, about, samples, days, hours, prices…
- Most of these don't change whether a customer finds or messages the person. They are "nice to have" but block the listing.
- Many of our users are on a cheap Android phone, typing in a second language. Every extra field loses people.

## Decision: one page, five things, everything else later
Research is mixed on one page vs steps. The rule of thumb is that below about 5–10 fields a single page does as well or better, as long as nothing is lost on back/refresh. With 5 fields, one page is the right call.

### The one page ("List yourself")
1. **Photo** (required). A big round tap target that opens the front camera, with the gallery as the second option.
2. **Name.** Prefilled from the account.
3. **What work do you do?** One search box with suggestions as they type ("plum…" → Plumber). If nothing matches, what they typed is kept and we file it under the closest sector ("Others"). No category tree.
4. **Where.** Filled automatically from the location detected on app open, shown as "Indiranagar, Bengaluru · Change". PIN is the fallback. A 3-chip row with "I go to customers" selected by default: *I go to customers / Customers come to me / Online*.
5. **Experience.** 4 chips (0–1, 2–5, 5–10, 10+ yrs). One tap.

If the work is regulated (doctor, nurse, pharmacist, lawyer, commercial driver…), one more field appears: *licence / registration number*. It stays private and is never shown publicly. Nobody else sees it.

Bottom of the page: **"Go live – ₹9/month"** (Razorpay autopay), with a quiet secondary **"Save, I'll pay later"** that keeps a free draft.

### Smart defaults instead of questions
| Was asked | Now |
|---|---|
| Days and hours | Mon–Sat, 9 AM–7 PM. Editable later |
| Travel radius | 10 km |
| Languages | From the phone language, plus English and Hindi. Editable later |
| Services and prices | One service = the work they chose, shown as "Ask for price" |
| Headline | Built from work and experience: "Plumber · 5 yrs" |
| Gender, "currently working", work setup | Dropped from sign-up. No customer-facing use today |
| Qualification, tasks, about, work photos, certificates | Optional, on My page after going live |
| Aadhaar / ID / verification | Not asked (owner decision) |

### After going live: "Make your page stronger"
My page shows a short checklist with a completeness bar: *add prices · add 3 work photos · write 2 lines about you · set your hours · add tasks · qualification*. Each item opens just that one section (already built as edit sections). We nudge with a notification after a day or two, never block.

### Trust without documents
- The phone number is already verified by OTP at sign-in. That is the baseline.
- A real face photo is required.
- Reviews and response time do the rest.
- A licence number is asked only for regulated work.

## Payment (₹9/month, autopay)
- Plans live in the database. Both the app and the website read them from the server, so no code holds the price.
  - Local/dev seed is now ₹9/month and ₹90/year.
  - **Live:** change it in the admin panel → Plans. That path already drops the old Razorpay plan so a new ₹9 plan is created at the next checkout. People already paying ₹199 stay on their old plan until it ends.
- Autopay is already how checkout works: Razorpay Subscriptions (UPI Autopay / card mandate). Minimum mandate is ₹1, so ₹9 works. Full Razorpay testing comes later, as agreed.
- Option for the business: first month free (₹1 mandate check, then ₹9/month). This would need a Razorpay offer or trial on the plan.

## Rule changes needed
- Publishing (`missingForPublish`) needs only: photo, work, location. Prices and hours stop blocking because they get defaults.
- Prices become optional on cards ("Ask for price" already exists).

## Build plan (Android app first, then the website's /pro/onboarding the same way)
1. `packages/domain`: the publish rule above, defaults (hours, radius, headline), a language-from-locale helper.
2. API: `POST /providers/me/quick` creates the profile, location, default hours and the first service in one call (one transaction, Zod-validated). This means one network round trip, which matters on slow connections.
3. Mobile: a new single-screen `onboarding` with the draft autosaved locally. The current step screens stay as the edit sections under My page.
4. My page: the "Make your page stronger" checklist.
5. Tests: API (quick create, regulated licence required, publish rule), domain; walk-through in the preview.

About 1–1.5 days of work. Nothing in the database changes except optional use of the fields added on 2026-12-16.

## Sources
- [Insivia: multi-step vs single long forms](https://www.insivia.com/multi-step-onboarding-vs-single-long-forms/)
- [CrazyEgg: form statistics](https://www.crazyegg.com/blog/form-statistics/)
- [137Foundry: when multi-step wins](https://dev.to/137foundry/why-multi-step-forms-outperform-long-single-page-forms-for-complex-signups-4lbp)
- [RevenueCat: shorter onboarding experiment](https://www.revenuecat.com/blog/growth/everlove-onboarding-experiment)
- [Razorpay: UPI Autopay recurring payments](https://razorpay.com/docs/payments/payment-gateway/s2s-integration/recurring-payments/upi?preferred-country=IN)
- [Justdial free listing guide](https://medium.com/@swipebilling/how-to-register-your-business-on-just-dial-37bf4a929ebe)
