# Trust and verification plan: how help proves people are real

Status: **proposal for owner approval** (2026-12-17). Nothing in here is built yet beyond what "Where we are today" lists.

## The short answer

- **Don't make people wait for an admin before they're listed.** A farmer or plumber who has to wait days for approval gives up, and they're exactly who we're for.
- **Don't call anyone "verified" until we've actually checked something.**
- **So:** list people straight away with an honest label, then move them up a visible trust ladder. Each step is checked by a machine or a person, and the public can see what was checked and when.
- **Show progress like a delivery tracker:** "Submitted → ID checked → Work under review → Verified".

## Where we are today (honest)

| What | Today | Problem |
|---|---|---|
| Phone | Confirmed by OTP at sign-in | Fine. This is real. |
| Aadhaar | Person types the 12-digit number; we check the checksum and store only last 4 digits plus a keyed hash | We **don't** know it's *their* Aadhaar. Anyone can type a valid number, so this proves nothing about identity. |
| Licence (doctors, lawyers, etc.) | Number required | Not checked against any register. |
| Work proof | Photos, certificates (self-uploaded) | Not reviewed. |
| Admin | An admin app exists with a verification review queue (`Verification` table, IDENTITY / QUALIFICATION) | Not connected to the new one-page listing, no tracker for the person. |
| Public card | "Listed" / live status, recommendations, help ID | No verification badges yet, which is correct for now. |

**Risk:** if we ever show "Verified" on the card based on today's data, we'd be misleading the public. That's the biggest trust and legal risk.

## The trust ladder (what each badge means)

Each level is a separate badge on the card and page. Tapping a badge shows "What we checked, and when".

| Level | Badge | How it's checked | Who checks | Cost to us | Time |
|---|---|---|---|---|---|
| 0 | **Phone confirmed** | OTP (already done) | Automatic | ~₹0 | Instant |
| 1 | **ID verified** | DigiLocker (Aadhaar document fetched with the person's consent), or UIDAI's Aadhaar app QR with face match, plus a selfie match to their card photo | Automatic | DigiLocker via an aggregator is reported at roughly ₹0–5 per fetch (unofficial estimates) | Minutes |
| 2 | **Work verified** | At least 2 of: a certificate or licence checked by admin (or fetched from DigiLocker, e.g. skill certificates); 3 recent work photos taken in the app (time and place stamped); 3+ recommendations from different phone-confirmed neighbours; for regulated work, licence checked against the council register | Admin review, with an SLA target of 48 hours | Staff time | 1–2 days |
| 3 | **Background checked** *(optional, paid add-on; later expected for work inside homes: maids, drivers, caregivers)* | Court-record / criminal check through a licensed vendor (IDfy, AuthBridge, OnGrid and others) | Vendor + admin | Reported roughly ₹800–3,000 per person (vendor and blog figures, no official rate cards) | 3–7 days |
| 4 | **Place verified** *(later, once GST is in place)* | Shop or business via GST / Udyam, or a field visit | Admin / field agent | Varies | Days |

Rules that keep it honest:
- A badge shows its date ("ID verified · Dec 2026"). ID is re-checked every 2 years and work every year.
- If someone changes their name or photo after ID verification, the ID badge pauses until a new selfie match.
- Reports from customers: 3 separate reports put the profile "under review" automatically (hidden from search until an admin looks).
- Never say "government verified". We can say "ID checked with DigiLocker".

## The tracker (the "Amazon delivery" feeling)

On the professional's Home, replacing the plain "Finish your work card" list:

```
Your work card
● Listed            17 Dec, 10:02   You're live. People can find you.
● ID check          17 Dec, 10:05   Verified with DigiLocker
◐ Work review       In progress     An admin is checking your certificate. Usually within 2 days.
○ Background check  Optional        Add it for ₹— to show "Background checked"
```

- Each step sends a push notification and an in-app message ("Your ID is verified").
- If something is rejected, the person sees why and what to upload instead, never a dead end.
- Admin side: one queue sorted by waiting time, with Approve / Ask for more / Reject (reason required), and an audit log of who decided what.

## Law and compliance (India), in plain words

1. **Stop collecting the raw Aadhaar number** once Level 1 is live. Typing it proves nothing. Rules for offline verifiers say not to collect or store the number (reported to be in section 8A of the Aadhaar Act; check the Act's text before relying on it).
   - The allowed routes for a private app are DigiLocker (with the person's consent) and **Aadhaar app verification**.
   - Aadhaar app verification needs registration with UIDAI as an "Offline Verification Seeking Entity" (OVSE). UIDAI says 300 entities had registered by November 2026.
   - Simplest start: a DigiLocker aggregator such as Cashfree, Decentro, Digio or Sandbox. Register directly with UIDAI or DigiLocker later, when volume justifies it.
2. **DPDP Act and Rules 2025:**
   - The Rules were notified on 13 Nov 2025.
   - Most business duties (clear consent notice, deletion on request, security, reporting breaches) apply from about **13 May 2027**.
   - Identity data must be the minimum needed, kept only as long as needed, and deletable.
3. **e-Shram:**
   - The Labour Ministry told online "aggregators" to onboard and connect by API to the e-Shram portal by 21 June 2026, under the Code on Social Security.
   - Urban Company, Swiggy, Zomato, Uber and others are reported as onboarded.
   - help is a directory, not an employer, so it may not count as an aggregator. **Get a lawyer's view.**
   - Either way, helping workers register on e-Shram is a strong government-friendly feature.
4. Background checks must go through a properly licensed vendor, with the worker's written consent.

## Competitors

- **Urban Company:** the strongest on trust. It runs everything itself: onboarding as a filter, training, verification through third-party vendors (AuthBridge is named), and up to ₹10,000 damage protection. But it's narrow: a few home-service categories, high commission, and it isn't an identity for everyone.
- **Justdial / Sulekha:** business directories. Justdial has a "Verified" badge for business details, but the method isn't public. The focus is shops and businesses, not individual workers.
- **New small apps** (NearBro, Mr.Helper, Solve24, ProNearMe, LocalTrust): many claim "KYC / Aadhaar verified" on their own word, with no public method.
- **Gap we can own:** *every* worker (farmer to tutor), honest step-by-step proof shown publicly, neighbour vouching, a voice intro, and a personal card and QR they carry offline.

## How we stay ahead if someone copies the idea

An idea can be copied. These are hard to copy:
1. **The trust graph.** Neighbour recommendations and years of history ("on help since 2026") build up over time. A copycat starts at zero.
2. **Being the honest one.** Public "what we checked, when" on every badge. Copycats tend to say "verified" without checking. If one gets caught, we look better.
3. **Offline presence.** Printed cards and shop-door QR stickers put the help brand on streets. That's a physical network.
4. **Government alignment.**
   - Help workers link e-Shram and show Skill India / DigiLocker certificates.
   - Pitch a district pilot ("every worker in X has a help ID").
   - Bodies like the Labour Ministry, NSDC and state skill missions look for exactly this.
5. **Built for people who don't type:** voice intro, local languages, a 1-page signup, ₹9/month. Hard to undercut on price.
6. **Density first.** Cover one district completely before spreading thin. A city full of real, recommended people beats a country full of empty listings.

## What I recommend, in order

| Stage | What | Needs from the owner | Rough effort |
|---|---|---|---|
| **1 (now)** | The tracker on Home; admin queue connected to the one-page listing; Level 0 and Level 2 badges (work photos taken in the app, certificates, 3+ recommendations); "what we checked" sheet; auto-hide after 3 reports | Nothing external | ~1 phase |
| **2** | Level 1 ID: DigiLocker via an aggregator, plus a selfie match; remove the raw Aadhaar field | Sign up with one aggregator (company KYC; may need GST) and choose a vendor | ~1 phase after vendor access |
| **3** | Paid background check add-on, expected for work inside homes | Vendor contract, price decision | ~½ phase |
| **4** | e-Shram link, Skill India certificates, district pilot proposal | Lawyer view on "aggregator"; government contact | Ongoing |

**Until Stage 2 is live:** keep the Aadhaar number field, but call it what it is, "Aadhaar on file (not yet verified)", and never show it as a badge.

## Sources

- Urban Company trust model: [YourStory 2026](https://yourstory.com/2026/02/urban-company-built-trust-indias-home-services-market), [AuthBridge on Urban Company](https://authbridge.com/?p=2119), [Urban Company safety blog](https://www.urbancompany.com/blog/urban-company-strengthens-safety-protocol-using-microsoft-azure-cognitive-services), [Urban Company electricians page (₹10,000 protection)](https://www.urbancompany.com/delhi-ncr-electricians-faridabad)
- Aadhaar rules: [UIDAI/PIB: 300 OVSEs onboarded](https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2333177&lang=1&reg=3), [Ikigai Law on the amendment rules](https://www.ikigailaw.com/article/658/aadhaar-authentication-and-offline-verification-amendment-rules), [Vinod Kothari on offline face matching](https://vinodkothari.com/2025/12/a-new-way-to-verify-aadhaar-offline-introduction-of-face-matching/), [Didit: Aadhaar eKYC routes](https://didit.me/blog/aadhaar-ekyc/), [Gridlines: offline verification guide](https://gridlines.io/blogs/what-is-aadhaar-offline-verification/)
- DigiLocker for businesses: [DigiLocker requester spec](https://entity.digilocker.gov.in/assets/img/Requester%20-%20Entity%20Locker%20API%20Specification_28_11_24.pdf), [Cashfree DigiLocker API](https://www.cashfree.com/digilocker-api/), [DigiLocker cost estimates (unofficial)](https://javajack.github.io/broking-kyc/vendors/identity/digilocker)
- DPDP timeline: [Legismith](https://legismith.com/dpdp-rules-2025-timeline/), [dpdpactindia.com](https://www.dpdpactindia.com/timeline.html)
- e-Shram aggregator deadline: [SCC Online](https://www.scconline.com/blog/post/2026/06/02/eshram-deadline-aggregators-june-21-gig-workers/), [DLA Piper](https://knowledge.dlapiper.com/dlapiperknowledge/globalemploymentlatestdevelopments/2026/india-mandates-aggregator-onboarding-to-eshram-portal-to-expand-social-security-coverage)
- Background check costs (vendor/blog figures): [SalaryBox 2026 guide](https://salarybox.in/blog/how-much-does-background-verification-cost-in-india-complete-pricing-guide-2026/), [IDfy](https://idfy.com/fastest-background-verification-service)
- Competitors: [NearBro](https://www.tribuneindia.com/news/business/nearbro-coms-ceo-yashish-saini-says-book-plumbers-electricians-painters-and-more-near-you-just-like-zomato-ola-and-uber), [Solve24](https://www.producthunt.com/p/solve24), [Mr.Helper](https://mr-helper-services.onrender.com/), [LocalTrust](https://peerpush.com/p/localtrust)
