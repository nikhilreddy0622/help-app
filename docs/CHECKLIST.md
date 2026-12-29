# Implementation checklist

## Security audit, 20 checks (owner request, 2026-12-24): DONE on branch `security-audit-20` (not pushed, not deployed)
- [x] Results and remaining risks: `docs/SECURITY_AUDIT.md`. Fixed: website script injection, admin lockout / second step / server sign-out, unverified-email capture, full account erasure + admin erase, field encryption, CSP + HTTPS, upload checks, packages.
- [x] Tests: `security.test.ts`, `web-security.test.ts`; whole API suite and all five type checks pass.
- [ ] By hand: restore drill, uptime alerts, turn on admin sign-in codes, decide autopay on account deletion.

## Jobs board + swipe nav (owner request, 2026-11-16) — DONE (local, not pushed)
- [x] Jobs backend: `JobPosting` model + migration `20261116085142_job_postings`, `jobs` module (search/get/reveal-phone/CRUD/status), contract in api-client, DTOs, validation. Verified end to end against Neon. 31/31 existing tests still pass.
- [~] Mobile swipe navigation: attempted with material-top-tabs pager; it would not register with expo-router (broke the app), so REVERTED. Tabs are tap-only (owner decision 2026-11-16). Swipe deferred to a different approach if revisited.
- [x] Mobile jobs UI: `app/jobs.tsx` (browse/search), `app/job/[id].tsx` (detail + phone reveal), `app/my-jobs.tsx` (provider manager), `app/job/edit.tsx` (post/edit). Entry points on customer home + provider dashboard.
- [ ] UI "de-AI-ify" / humanization pass across web + mobile — NOT started (large, subjective; separate task).
- Note: all typechecks pass (9/9). Nothing pushed or deployed per owner instruction (local only).

## IN PROGRESS: directory/mediator pivot (owner request, 2026-11-14) — resume here
Customers only browse, compare, save, chat in-app, reveal phone (with Copy) and review. NO booking requests.
- [x] domain: `presence.ts` (AVAILABLE/BUSY/AWAY + message + until auto-return, pause = hidden, freshness, auto-reply), `canReviewProvider` (provider replied in a chat, once). booking.ts REMOVED. 16/16 tests pass.
- [ ] contract (packages/types, validation, api-client): remove Booking*/enquiries/bookings/quotes/admin bookings and disputes; ProviderCard gets status, statusMessage, statusUntil, statusUpdatedAt, availableNow, plus a label; add conversations.{start(providerId,msg), list, get, messages, send, markRead}; providers.revealPhone(id) → {phone} (login required, logs a ContactEvent, respects showPhone); providers.me: setStatus({status,message,until}), setVisibility(visible), insights(days) (views, impressions, chats, phone reveals, saves), quickReplies get/set, contactSettings {showPhone, autoReplyEnabled}; reviews.create({providerId,...ratings}) + reviews.eligibility(providerId); users.recentlyViewed; support uses providerId instead of bookingId; RealtimeEvent: message.created {conversationId}, drop booking.updated; Report target CONVERSATION instead of BOOKING.
- [ ] API: schema (ProviderProfile presenceStatus/statusMessage/statusUntil/statusUpdatedAt/isPaused/showPhone/autoReply/quickReplies; Conversation (unique customer+provider) replaces Enquiry/Booking/BookingEvent; Message.conversationId; Review unique (authorId, providerId); ContactEvent), regenerate migrations (dev DB only, safe to reset), discovery excludes paused, auto-reply once per status period, daily "Are you available today?" job, update tests.
- [ ] Mobile/web: customer tabs Home·Explore·Messages·Saved·Profile; profile CTA "Chat" + "Show phone"; status pill + message + "Updated 2h ago" on cards/profile; provider tabs Dashboard (status card + Show-profile toggle at top)·Messages·Insights·Profile·Settings; quick replies in chat; remove booking screens.
- [ ] Admin: remove bookings/disputes module; providers list shows status/paused.


_Last updated 2026-11-14. Read this first when resuming._

## Status
- [x] Planning, proposal, decisions (docs/PROPOSAL.md, docs/DECISIONS.md)
- [x] Design canvas (design system + 4 customer screens), brand "help" (packages/ui-tokens/src/brand.ts)
- [x] Shared packages: domain (15 tests passing), validation, types, api-client (= API contract), ui-tokens
- [x] Prisma schema (infrastructure/database/schema.prisma)
- [x] apps/admin: all PRD §19 modules + support desk + forgot/reset/change password; typecheck + build pass
- [x] apps/mobile: customer + provider modes, onboarding, notifications (realtime, banner, centre, push deep links), email OTP + recovery, support, compare, quotes, receipts; `tsc --noEmit` passes. NO Expo build run (owner: plan device builds later)
- [x] apps/web: SSR public pages, customer + provider areas, notifications, auth, support, compare; typecheck + build pass
- [x] services/api: every api-client route implemented, plus realtime SSE (LISTEN/NOTIFY), email OTP, admin reset, support desk, branded emails, 6 pg-boss jobs, seed. Typecheck + build pass; 27 tests pass against plain Postgres 17. Migrations are generated in infrastructure/database/migrations but the PostGIS path is UNTESTED (Docker never started). Tests need TEST_DATABASE_URL.

## Integration pass results (2026-11-14)
- `pnpm typecheck`: 9/9 packages, 0 errors. `pnpm build`: api, web, admin succeed (mobile intentionally not built).
- `pnpm test`: domain 15/15 pass; API 27 tests SKIPPED because there was no database (Docker daemon not responding).
- Done: SUPPORT upload purpose (contract + API + mobile + web); message order documented (newest first).
- Remaining: start Docker Desktop, then run step 3 below; admin support links to detail pages; admin column names vs real API.

## Running locally (no Docker needed)
- DB: `node infrastructure/devdb/start.mjs` (project-local Postgres 17, port 54329; ports 5432/5433 are used by system Postgres). PostGIS is not available locally → discovery uses the haversine fallback; migrations skip PostGIS objects when the extension is missing.
- 27/27 API tests PASS against it (`TEST_DATABASE_URL=postgresql://help:help@localhost:54329/help_test`).
- API :4000 (`pnpm --filter @help/api dev`), web :5173, admin :5174, mobile web preview :8081 (`npx expo start --web`; native maps/time picker are shimmed for web only in apps/mobile/shims).
- Known: mobile web preview shows a dev-only warning "Received false for a non-boolean attribute" (react-native-web prop) — cosmetic.

## Final integration pass (next session)
1. `pnpm install` at root; all apps are on React 19 (Expo SDK 58 decides).
2. `pnpm typecheck` across the repo and fix errors.
3. Start Docker → `pnpm db:up` → `pnpm db:migrate` → `SEED_DEMO=true pnpm db:seed` → `pnpm --filter @help/api test`.
4. Contract fixes:
   - add a `SUPPORT` purpose to `UploadSignSchema` and `media.sign` (mobile/web currently use ENQUIRY for support attachments)
   - confirm `messages.list` returns newest first, with `nextCursor` pointing to older messages (mobile/web assume this)
   - admin support ticket → link to user/booking detail (currently goes to the list pages)
   - admin table column names vs real API fields (admin guesses several names)
5. `pnpm build` across the repo.
6. Update README/docs/API.md, then commit (owner approval needed to commit).

## Later (owner decides)
- `.env` values: Neon, Razorpay, Google client ids, SMTP, Cloudinary, FCM, MSG91
- Expo dev build and device testing (Razorpay and Google sign-in need a dev build)
- Razorpay KYC, SMS DLT registration, store accounts, legal review of policy pages
- Map pins (provider coordinates are private by design; consider approximate pins)
- Hindi/regional language UI

## 2026-11-21 launch fixes
- [x] Final legal text (terms, privacy, refunds, grievance) shared from `@help/domain`; no placeholders left (web + app)
- [x] Public `/delete-account` page (no login), linked in footer and legal pages
- [x] Website jobs board: `/jobs` (search, type filter) and `/jobs/:id` (log in to see number, copy button)
- [x] Admin panel restyled to the brand theme (sidebar, cards, buttons, login)
- [x] Profile photo fix: account photo and professional photo now stay in sync; account photo saves on upload
- [ ] App needs a new build for the legal text and photo auto-save (API part is live)

## 2026-11-23 marketing assets
- [x] `marketing/`: 5:21 explainer, 4 YouTube walkthroughs, 6 reels, 4 Shorts, thumbnails, 10-slide sales deck (see marketing/README.md)
- [x] Pipeline in `marketing/_tools` (local capture, Kokoro TTS, generated music, PIL+ffmpeg, pptxgenjs); claims checked against marketing/BRIEF.md

## 2026-12-04 slow / sleeping / missing connection hardening
- [x] API client: 20s request timeout (5s for website SSR), connection failures become `NETWORK` errors, a network drop during token refresh no longer signs the user out
- [x] App: React Query cache saved to AsyncStorage (24h) and restored before the splash hides; cleared on sign-out, session expiry and sign-in
- [x] App: saved profile (`help.me`, SecureStore) opens the app instantly offline; checked in the background
- [x] App: `networkMode: 'always'` (no silent paused screens), retry network/5xx twice with backoff, never 4xx
- [x] App: shared ErrorState ("You're offline" / "Couldn't load X" + Try again); saved data always wins over errors; false empty states fixed (home categories, reviews, map, plan label, plans list)
- [x] App: Edit job and Hours step no longer show or save a blank form when the record didn't load
- [x] App: connection pill (offline / can't reach help / "Connecting…" after 4s), re-check every 12s and on foreground, failed + stale screens reload on reconnect; AppState drives focus refetch
- [x] Website: branded loader inside #root for client-rendered pages; queries don't pause offline; HTML revalidates, /assets immutable (already)
- [x] Tested locally (Expo web + test proxy): reopen offline, fresh install offline, unvisited screen offline, recovery, 45s cold start
- [ ] Needs a new app build (new native modules: AsyncStorage, NetInfo). Remove `apps/mobile/.env.local` before building
- [ ] Not tried on a real phone (airplane mode, background/foreground)
- [ ] Owner decision: Render free plan sleeps after ~15 min idle (cold start). Paid always-on plan, or a keep-warm ping

## 2026-12-04 certificates, medals and achievements (owner request)
- [x] New optional `ProviderCredential` table (kind CERTIFICATE / MEDAL / ACHIEVEMENT; title, issuer, issued/expiry month, credential ID, verify link, description, proof photo). Migration `20261204120000_provider_credentials`
- [x] Shared: `CredentialSchema` (no future dates, only certificates expire, expiry after issue, https links), `CredentialDto`, domain helpers (labels, date line, expired, sort) with tests
- [x] API: `GET/POST /providers/me/credentials`, `PUT/DELETE /providers/me/credentials/:id` (owner only, limit 30, soft delete); included in `providers/me` and the public profile; wiped on account deletion, included in data export
- [x] App: "Certificates and awards" row in Your profile → manage screen grouped by type → add/edit form (month picker, proof photo, remove); public profile showcase (top 3, show all, proof viewer, "Show credential" opens in-app)
- [x] Website: "Certificates and awards" section and tab on the profile page
- [x] Tested locally: API create/edit/clear/delete, validation, other user blocked; app add flow and public profile render
- [ ] Editing from the website (pro settings) not built; professionals edit in the app
- [ ] Self-reported: shown as "added by the professional"; no admin review yet
- [ ] Needs the next app build (new screens). Production DB gets the migration on the next Render deploy
- Note: the 2 API tests that failed earlier pass now; the test database just needed the latest migrations

## Known issues
- Mobile chat and SSE assume the API behaviour noted above; nothing has run against a live API yet
- Admin: Payments totals cover loaded rows only; bundle not code-split
- iOS 1.0 (build 6) approved and LIVE on the App Store on 2026-12-22: https://apps.apple.com/in/app/help-bharath/id6850120835 . It was submitted 2026-12-21 with the old navy/teal icon (apps/ios/assets/icon-ios.png). Android uses the black/orange icon. After launch: copy the Android icon to iOS and ship it as 1.0.1 (needs a new native build and review). China mainland was removed from App Store availability (needs Security Assessment + AIGC filing to add back).

## 2026-12-05 iOS app (owner request: separate iPhone app)
- [x] `apps/ios` (`@help/ios`): separate copy of the Expo app; same API and shared packages. Bundle `com.helpbharath.app`, iPhone only, portrait, privacy manifest, permission texts, no camera/mic/background location, export compliance set, eas.json (simulator/preview/production + submit)
- [x] Sign in with Apple: app button (Apple's own) + `POST /auth/apple` (JWKS-verified identity token, same email-linking rules as Google); `APPLE` identity + `appleRefreshToken`, migration `20261205090000_apple_sign_in`; Apple sign-in revoked on account deletion (needs APPLE_TEAM_ID/KEY_ID/PRIVATE_KEY_B64)
- [x] iPhone push: app registers Expo push tokens; API sends `ExponentPushToken[...]` via Expo push service, FCM tokens via firebase-admin as before
- [x] No payments on iOS (Apple 3.1.1): Razorpay, plan picker, prices, payment history and refund policy removed; setup ends with "Review → Finish setup"; plan screen shows status only
- [x] Phone sign-in hidden on iOS (SMS not live); Google button only when GOOGLE_IOS_URL_SCHEME is set at build time
- [x] Chat ⋯ menu: report chat / block user (Apple 1.2), iOS app only
- [x] Privacy policy lists Apple and Expo
- [x] App Store kit in `docs/app-store/` (listing, App Store Connect answers, owner steps, 7 screenshots at 6.9" and 6.5", icon)
- [x] Tested: all typechecks pass, API 33/33 tests pass (incl. Apple sign-in), iOS screens checked in the browser preview against the local DB
- [ ] Not built or run on a real iPhone yet (needs the Apple Developer account + EAS build); Apple button, push and Apple revoke only work on device
- [ ] Owner: Render env vars, Apple keys, App Store Connect app, EAS build + TestFlight (see docs/app-store/OWNER_STEPS.md)
- Known: features added to `apps/mobile` must be copied to `apps/ios` by hand

## 2026-12-14 redesign: people-first home, search, new look (owner request; Android app + website, iOS later)
- [x] New look: brick red (#B8432E, like painted shop signboards) on white with warm neutrals; replaces teal and an interim Airbnb-like coral. Shared tokens in `packages/ui-tokens` (old `teal*` names kept, now brick shades). Lighter headings (no 800 weights), hairline-bordered cards, 12px buttons, 16px cards
- [x] Android Discover and category results (owner, 2026-12-14): round search box with a round filter button beside it (opens the full filters sheet; count badge when filters are on); no location pill, title, filter chips, result count or List/Map view.
- [x] Location fix (Android): PIN code and "Use current location" now look up the place through our API (`/discovery/geocode`, `/discovery/reverse-geocode`, OpenStreetMap) with the phone geocoder as fallback, so the pill shows the area name (e.g. PIN 560038 -> Indiranagar) instead of "Current location". New `api.discovery.geocodePin`. GPS path not testable in the web preview; check on a phone Green availability ring/dot removed from all photos. Home sectors: first 12 as a 3-per-row grid that scrolls with the page, then "More sectors": the remaining ones in a sideways strip two tiles high (arrow opens the A–Z list)
- [x] Android home (owner, 2026-12-14): sectors only, no profiles. Pinned search + location, then "All sectors": a 3-per-row grid of every sector with its symbol on a soft tile and the name below; sectors with people near you first, then A to Z; tap opens the sector. "Browse all kinds of work" (A–Z list) below. Profiles live on Discover. (Briefly tried rows of people on home; reverted.) `GET /discovery/faces` now also returns public id, experienceYears, availableNow and verified (test updated; still no phone/email/address). iOS and website home are unchanged; they ignore the extra fields
- [x] Android app (2026-12-14, owner sent an Instagram follower-list example): people now show as rows — round photo (green ring when available now), name + verified tick, "Plumber since 2024", ★ rating · distance, Message button (sign-in first) and save heart; long-press adds to Compare. Horizontal strips use the same round photo with a Message button; Register preview matches. iOS and website still use the earlier photo card
- [x] One person card everywhere (app + website), owner picked the "photo card": square photo with "● Available" tag, heart and Compare on the photo; name + rating; "Plumber since 2024"; distance · price. Two per row in lists; home work tiles use the same shape (photo of someone nearby). Same photo style, quiet rating (★ 4.5 (2) / "New on help"), identity line "Electrician since 2012" (`workSince` in `@help/domain`)
- [x] Home (app + website): search and location pinned at the top; up to 6 rows of work that has people near you; each tile shows the faces of nearby people who do it (new public `GET /discovery/faces`, name/photo/slug only); one "Browse all kinds of work" link to an A–Z list that opens one group at a time. Banners, "What do you need today?", top rated, blog and FAQ removed from home
- [x] Smart search (`matchCategories` / `directCategory` / `nameMatches` in `@help/domain`): a work name ("plumber", "physio", "tutor") opens that work directly; names show under "People". App: new full-screen `/search`; Discover tab suggests matching work; website: suggestions dropdown on home and /search
- [x] App tabs: Home · Discover · Register · Messages · Profile. Jobs board moved to Profile (stack screen with back); notifications bell on Messages; Profile has Notifications row
- [x] Register page rebuilt around a preview of the person's own card; signed-out Messages and Profile show real people near you instead of a lone sentence
- [x] Tests: domain 27/27 (incl. search + identity), API 35/35 (incl. faces endpoint); all typechecks pass. Checked in the app web preview and website preview against the local demo DB
- [x] iOS app (`apps/ios`) updated to the same redesign (copied the changed screens and components; Apple sign-in, Apple push and no-payments differences kept). iOS typecheck passes; checked in the iOS web preview (welcome, Discover). `apps/ios/.env.local` was added for the local preview: delete it before any iOS build
- [ ] "Cardiologist" and other doctor specialities are not in the catalogue (Health & Wellness has physio, dietitian, counsellor…); adding doctors is an owner decision
- [ ] App icon, splash and store screenshots still use the old navy/teal mark; regenerate after the look is approved
- [ ] Needs a new Android build and a website + API deploy (faces endpoint). Remove `apps/mobile/.env.local` before building

## 2026-12-16 professional registration (owner PDF), no verification, auto location (Android app only)
Done (local DB only; typecheck, tests and preview walk all run):
- Registration rebuilt to the owner's PDF: intro screen, then Basic info, Your work, Profile, Location and hours, Prices, Go live. The PDF's Step 5 (verification) is skipped by owner decision.
  - New private fields on ProviderProfile: gender, currentlyWorking, qualificationLevel, licenceStatus, licenceNumber, workSetup, serviceDelivery.
    - Migration `20261216090000_provider_registration_details`.
    - Owner-only (`/providers/me` → `details`); never in public endpoints.
  - Options and rules live in `packages/domain/src/registration.ts`: experience buckets, qualifications, licence, work setup, service mode, tasks per kind of work, regulated-work check.
  - Regulated work (doctor, nurse, commercial driver…) hides "Not applicable"; nothing pre-selects "Yes".
  - "Others" in the profession picker (choose the closest sector, then type the work).
  - Online-only professionals skip the address; they are placed by PIN.
  - Per-day hours are supported; existing hours with breaks are kept unless changed.
  - Profile photo is compulsory, from the camera or the gallery (camera permission added to `app.json`). About yourself is limited to 300 characters. Work-sample photos are optional.
  - The plan step keeps the existing subscription flow, with the same plans for everyone.
- Publishing now also needs a profile photo (`missingForPublish` → `photo`). The test helper adds a photo.
- Verification UI removed from the app:
  - Ticks on cards and tiles.
  - "Verified by help" on the profile.
  - The Compare row and the "Verified only" filter.
  - The verification edit row.
  - Plan feature lines mentioning verification.
  - The backend is untouched.
- Location is auto-detected on app open (like Urban Company). Permission is asked once. A place the person picked themselves is never overwritten. If refused, the app stays on the default city.
- Professional mode now looks like customer mode:
  - Same `TabHeader`.
  - The same "Customer / Professional" pill in the header.
  - Tabs: Home, Insights, My page, Messages, Profile.
  - The status note is folded away.
  - The info banner uses the brand tint.
- Dashboard "still needed" items now read in plain words and link to "Continue registration".
- Checks: mobile tsc clean · domain 26/26 · API 35/35 · registration walked end to end in the mobile-web preview (stopped before payment).

Remaining / known issues:
- Deploy the API and run the migration **before** releasing this app version, or Android saves of the new fields fail.
- Remove `apps/mobile/.env.local` and `apps/ios/.env.local` before any build.
- Work samples are photos only. Video needs signed video upload support on the server.
- Gallery and camera upload was not tried in the preview, to avoid writing test images to the real Cloudinary account. Test on a device.
- GPS auto-detect can't be tested in the web preview. Test on a device.
- Dev-only warning `ROUTE_NAMES_CHANGED` on mode switch. It existed before this change and does not appear in production.
- The sector and category catalog is being replaced separately from the owner's new docx. Task suggestions match loosely by name and need no change.
- iOS and website are not changed (owner: Android only for now).

## 2026-12-16 — New business sectors and categories (owner document "sectors and categories 3")
- DONE: `infrastructure/database/sectors.json`: 20 sectors with short names for the Home tiles and 238 categories exactly as in the document (overlapping sectors kept as written).
- DONE: `infrastructure/database/sectors-legacy.json`: each of the 455 old catalog services (and 45 old seed slugs) maps to its closest new category. Old service names and keywords become search words on the new category, plus everyday words like doctor, nurse, CA, maid, packers and vet.
- DONE: `services/api/src/scripts/import-sectors.ts`: idempotent import that moves professionals, offerings, jobs and live requests, then hides the old categories (`isActive=false`, never deleted).
- Local demo DB: 20 sectors and 238 categories active, 510 old entries hidden, all 32 demo professionals on active categories, a second run changes nothing.
- Verified: the API tests pass (35/35). The Home grid and sector pages show the new catalog in the mobile-web preview. Everyday words resolve to the right category (checked with `directCategory`).
- PENDING (needs owner OK): run the import on production after the API deploy:
  `pnpm --filter @help/api exec tsx --env-file-if-exists=.env src/scripts/import-sectors.ts --dry`, then without `--dry`.
- Known issues:
  - The test DB still uses the old seed catalog (tests only need a category).
  - `seed.ts` still creates the old seed groups. Run `import-sectors.ts` after any reseed.
  - The website reads categories from the API, so it shows the new sectors automatically, but icons not in its icon map fall back to a default (website not touched, per owner).

## 2026-12-16 — Live rollout
- DONE (live DB, owner approved): new sectors imported. 20 sectors and 238 categories are active, 511 old ones are hidden, and all 44 live professionals are on active categories. "Mechanic" and "Teacher" were corrected by hand.
- DONE (live DB): migrations `20261205090000_apple_sign_in` and `20261216090000_provider_registration_details` applied.
- DONE: screen pass in the mobile-web preview (customer tabs, search, sector, profile, PIN, sign-in, professional tabs, chat, edit sections).
- FIXED: dashboard completeness showed 1% instead of 100%.
- FIXED: two "Notifications" rows on Profile; one is now "Notification settings".
- FIXED: the web preview lost its sign-in on reload (it now uses localStorage on web only).
- FIXED: registration redirected to sign-in before the session had loaded.
- IN PROGRESS: EAS production build 07c632de (version code bumped automatically). Submit to Play only after the API is deployed (push to main, then Render).
- Note: the build archive is 274 MB. Add an `.easignore` (marketing.zip, .gemini, apps/web, apps/ios) to speed up uploads.
- DONE: API deployed (push d2638d9). Render served the new code about 100 s later, with 258 categories and 20 sectors live.
- DONE: EAS production build 07c632de, version 0.1.0 (versionCode 3), AAB ready.
- BLOCKED: `eas submit` needs a Google Play service account key, which can't be set up non-interactively. Upload the AAB in Play Console by hand, or run `eas submit -p android` once interactively to add the key.

## 2026-12-17 pricing ₹9/month + simple-listing proposal
- Seed plans are now ₹9/month and ₹90/year (local DB updated; verification feature line dropped). **Live price must be changed in admin → Plans**, which creates a new Razorpay plan on the next checkout. Autopay = existing Razorpay Subscriptions; full test later.
- Proposal for a one-page, 5-field listing is in `docs/REGISTRATION_SIMPLE.md`. Not built; waiting for the owner's go-ahead.

## 2026-12-17 — App redesign, help ID, one-page listing, demo payments (owner gave full ownership)
- DONE: New look across the app. Marigold is the one loud colour (primary buttons, active tab, the ID card), with warm chalk, white paper and ink. Display type is Sora, body is Figtree. Tokens live in `packages/ui-tokens`; the website follows them automatically.
- DONE: Feel. Gentle tap, page and success sounds plus light vibration on every button, chip, tab and card (`apps/mobile/lib/feel.ts`, our own synthesized clips in `assets/sounds`). Profile → "Sounds and vibration" turns both off.
- DONE: help loader. The "h" writes itself, then the marigold dot drops in (`components/Logo.tsx` `HelpMark`/`BrandLoader`), with a reduced-motion fallback.
- DONE: Custom tab bar with a sliding pill and a raised marigold "Get listed" centre tab.
- DONE: help ID card (`components/identity/IdCard.tsx`). The ID number comes from `helpIdNumber()` in `@help/domain`. It appears on Home, Get listed, sign-in, the professional Home (with Share), the public profile and the celebration screen. It shows public facts only.
- DONE: One-page listing (`components/onboarding/QuickListing.tsx`, `POST /providers/me/quick`).
  - Fields: photo, name, work (or "Other"), years, auto location with map change and PIN, how you work, Aadhaar, and a licence field only for regulated work.
  - The card preview fills in live. The listing is published with Mon–Sat 9–7 default hours.
  - The old step editors remain for "My page" section edits.
- DONE: Aadhaar (owner: required, no DigiLocker for now).
  - Format plus Verhoeff checksum is checked in `@help/validation`.
  - Only the last 4 digits and a keyed HMAC (used to catch duplicates) are stored. The full number is never stored or returned.
  - Migration `20261217090000_provider_aadhaar` is applied to the local `help` and `help_test` databases.
- DONE: Demo payments (`PAYMENTS_MODE=demo`, `POST /subscriptions/demo-pay`, `GET /subscriptions/mode`). The plan activates through `applyStatus` with a ₹-amount payment marked `method=demo`, and no money moves. The endpoint returns 403 when the mode is `razorpay`. The listing payment sheet, the Plan screen and the old plan step all use it.
- DONE: Customer Home rebuilt: people near you (portrait cards with "Free now"), find by work, and the "Get my help ID" card. Get listed tab and sign-in screen rebuilt around the ID card.
- DONE: Professional Home rebuilt: ID card with Share and See my page, one-tap Free/Busy/Away that saves instantly, 30-day numbers, and a "Make your page stronger" checklist.
- DONE: Public profile opens with the person's ID card. Tabs are ink. Button icons always take the label colour.
- Rule change: publishing no longer needs a priced service (`missingForPublish`); cards show "Ask for price".
- Tests: domain 30/30, validation 3/3, API 40/40 (new `test/listing.test.ts`: quick listing, Aadhaar storage, bad or duplicate Aadhaar, licence rule, demo pay on/off). Mobile and web typecheck are clean.
- Verified in the mobile-web preview: new user signs in → one-page form → errors → wrong Aadhaar caught → save → ₹9 demo pay → celebration → listed (local DB checked: ACTIVE, discoverable, last-4 only).
- PENDING before release:
  - Deploy the API and run migration `20261217090000_provider_aadhaar` on live.
  - Set `PAYMENTS_MODE=demo` on Render until Razorpay goes live.
  - Live price change in admin → Plans.
  - Remove the `.env.local` files before any build.
- NOT TESTED: real sounds and vibration, camera, GPS and photo upload on a phone (the web preview has no sound or haptics). The web preview used a placeholder photo set in the local DB.
- Known issues: the dev-only "ROUTE_NAMES_CHANGED" toast on mode switch (existed before). Insights charts look empty for brand-new professionals.
- 2026-12-17 follow-up (owner review):
  - Our own `Toggle` replaces the system Switch everywhere. The web version showed a teal knob on an orange track.
  - Primary buttons are now ink with white text. Marigold is kept for accents only: the card, the centre tab and highlights.
  - Duplicate "Post a job" button and double footer border removed (My jobs, job editor).
  - Stats use 2×2 `StatTile`s on Home and Insights. Insights has one main chart with an empty-state message.
  - "help ID" is renamed "Work card", so it doesn't look like a government ID. The card shows the help logo plus "Work card", and the garland no longer clips.

## 2026-12-17 — help ID, share kit, neighbour recommendations, voice intro, in-app messages
Done (running, tested):
- **help ID**: a permanent 8-digit number per professional, shown as "HLP 8182 2176".
  - Column `ProviderProfile.helpId` (unique). Migration `20261217120000_help_id_recommend_voice` backfills existing profiles.
  - Allocated in `ensureHelpId`. Shared format/parse/generate rules live in `@help/domain` (`formatHelpId`, `parseHelpId`, `newHelpId`).
  - `GET /providers/id/:helpId` returns the page slug. Typing a help ID in Search opens that person.
- **Work card**: shows the help ID, a QR code to the public page (`QrCode`, drawn with `qrcode-generator` and SVG) and the "Recommended by N neighbours" count.
- **Share kit** (`ShareKit`):
  - Send link (WhatsApp or any app), copy link, full-screen QR.
  - "Share as picture" for WhatsApp Status uses `react-native-view-shot` and `expo-sharing`. It only appears once the next app build includes those native modules, and is hidden on web.
- **Neighbour recommendations**:
  - New `Recommendation` table. `POST`/`DELETE /providers/:id/recommend`: one per person, can be taken back, not for yourself, 20 a day.
  - Only the count is public; who recommended is never exposed.
  - `RecommendCard` on the public page; owners see their own count.
- **Voice intro**:
  - 15-second recording (`VoiceRecorder` on Home) and playback (`VoicePlayer` on the public page).
  - `AUDIO` upload purpose (m4a/mp3/webm/aac, 2 MB). `PUT /providers/me/voice`.
  - Microphone permission turned on in app.json, with the expo-audio permission text.
- **In-app messages, no system pop-ups**:
  - `ToastHost` and `DialogHost` are mounted at the root. `lib/alert.ts` replaces React Native's Alert in all 27 files.
  - Notices become toasts (success, warning or info). Questions become our own dialog.
- **Friendly errors**:
  - `errorMessage` never shows technical text: network → "We can't reach help right now…", 5xx → "Something went wrong on our side…", and code-looking messages are filtered out.
  - The crash screen is branded. Stack details show in dev builds only, behind a toggle.
- Owners no longer see Save / Block / Report on their own page.
- Tests: API 45/45 (new `test/identity.test.ts`: 5 tests), domain 29/29, validation 3/3. Mobile and web `tsc` clean.
- Checked in the preview: card with help ID and QR, share sheet, copy-link toast, voice card, help ID search (found / not found), in-app block dialog.

Not tested here (needs a phone build): recording and playing a voice intro, share-as-picture, real QR scanning.

Before release:
- Run the migration on live.
- **Play Console Data safety: add "Audio → Voice or sound recordings"** (optional, user-provided, shown publicly on their page), since the app now uses the microphone.
- New native modules (expo-sharing, react-native-view-shot, expo-audio recording) need a new app build.
- 2026-12-17 card back:
  - Tap the work card to flip it (`FlipCard`).
  - The back (`CardBack`) holds printable facts only: up to 3 prices, working hours ("Mon–Sat · 9 AM – 7 PM", `hoursSummary`), languages, recommendations and the site address.
  - Owner decision: no voice on the card, since it is shared as a picture and printed. The voice plays on the public page; when a voice intro exists, the front's QR says "Scan to hear me".
  - `MyProvider.workingRules` added.
  - Local test profile Ravi has 2 sample prices and languages (local DB only).

## 2026-12-17 — owner review round 3
Done (typecheck clean; API 46/46; checked in preview):
- **Numbers and phones**:
  - `Input` has `digits` (letters dropped instantly) and `prefix` (fixed "+91" / "₹").
  - Used on job pay and openings, and service price.
  - Phones show as "+91 90000 77001" (`localPhone`).
- **Calmer colour**:
  - Peach soft fills are now warm neutrals (ui-tokens `accent*`, `teal*Tint/Soft`).
  - Rust fills are now ink: Message buttons, own chat and support bubbles, unread badge, filter, slider, stepper.
  - Profile header is white. The centre "Get listed" tab is an ink circle. Home "work card" block is white.
  - Orange is kept for the work card and small highlights.
- **Insights**: one daily chart with a faint marker for every day, ink bars and body-font figures.
- **Live work card**:
  - The card shows live status (Free now / Busy / Away).
  - Any successful change to my profile (`onWrite` hook in the api client → `lib/query.ts`) refreshes My provider, Home and public page data.
  - The public page re-checks every 30s.
  - Saved-data cache bumped to v2.
- **Empty screens**: `EmptyState` supports how-it-works `steps`. My jobs and Messages (both modes) use them, and professional Messages has "Share my card".
- **help ID search everywhere** (`HelpIdHit`, `useOpenHelpId`): Search, Discover, All kinds of work and category pages. Typing "HLP 8182 2176" / "8182 2176" / "81822176" shows "Open HLP …".
- **Recent searches**:
  - `DELETE /users/me/recent-searches` and `/:id` (own only, tested).
  - Search has "Clear all" and × per item; Discover has "Clear".
- **Jobs findable**: "Looking for work?" card on Home with the count of nearby jobs, and a "Jobs near you" chip on Discover.
- **App icon, splash, Android adaptive icon, favicon and notification icon redrawn in the current brand** (ink, white h, marigold dot). They were still the old navy #172B4D. app.json colours updated. The animated logo (`HelpMark`, `BrandLoader`) already existed: start-up, setup, slow connection and crash screen.

Needs the next app build: the new icons and splash.

- **Verification research**: `docs/VERIFICATION_PLAN.md`, a proposal for a trust ladder with a progress tracker, DigiLocker ID checks, admin work review and an optional background check. Waiting for owner approval; nothing built yet.

## 2026-12-18: business review round (notes and sample registration)
Done (typecheck clean for mobile, web and API; domain tests 29/29). The local DB (Docker) would not start, so **API tests were not run this round**.
- **Home (app and website)**: location on top with Search right under it; People near you; "Explore categories" with the 20 main sectors in fixed PDF order (Health first, the same in every region); "More categories" opens the full list; the help card at the bottom with View / Get my help card.
- **More categories**: industries 21–55 from the two new documents (512 professions) were added to `sectors.json`, and a migration (`20261218090000_more_categories`) adds them.
- **No counts** on category tiles, lists or category pages. Search boxes say only "Search".
- **Jobs removed** from the app (screens, Home card, Discover chip, Profile and dashboard links) and the website (routes, menu, footer). The API endpoints stay for now, unused.
- **Registration**: the simple sample form, with photo, name, email and phone (from the account), profession, experience, skills, about (200), and location.
  - No Aadhaar, licence or "how do you work".
  - The server accepts this (`aadhaar` optional, `skills`, `bio`).
  - The website's sign-up drops the services, hours, portfolio and verification steps.
- **help card**: redrawn to the sketch. Photo on the left; name, work and area on the right; help ID with state code ("AP 8182 2176", from the PIN) bottom-left; "help Bharat" bottom-right. Search still accepts "HLP …" and plain digits.
- **Navigation**:
  - The bottom tab bar now shows on category and All categories pages.
  - Swiping sideways moves between Home, Discover, Messages and Profile.
  - The sign-in screen has a back button.
- **People near you removed** (owner, same day) from Home, Messages, Profile, Get listed and the website home.
- **Colour**: "Available" pills, status dots and ratings are ink instead of green.

## 2026-12-18 — recognition-first cleanup, work location, admin (uncommitted)
Done (typechecked: mobile, ios, web, admin, api; domain tests 29/29; checked in local preview against the local test DB):
- No Free/Busy/Away status anywhere; "Show me in search" moved to Profile settings.
- Likes (red heart) + saves (bookmark) with counts; reviews, prices, working hours removed from profiles.
- Work location: Around my area / Across states / All of India (ProviderProfile.workScope, workStates; migration 20261218130000_work_scope). Search includes state-wide and India-wide people.
- Category requests (SectorRequest; migration 20261218140000_sector_requests): app, website, and "Others" at sign-up. Admin page reviews them.
- Admin: People and places page, richer Users list, Categories grouped with People count and guarded Remove (409 CATEGORY_IN_USE), super admin created from ADMIN_EMAIL/ADMIN_PASSWORD at every API start, help-admin static site in render.yaml.
- More categories tile on Home; Insights simplified (likes instead of reply rate).
- Chat Report/Block menu.
- iOS app synced to the Android app, keeping Sign in with Apple and no in-app payments.
Remaining / known:
- Nothing committed or pushed. Migrations run on Render at deploy.
- API test suite not run (no test DB on the embedded Postgres).
- apps/ios local `pnpm install` failed on a locked file while dev servers ran; the lockfile already lists the new iOS packages.
- Admin "Edit" cannot move a sub-category back to a main sector (parent can only be changed to another sector).

## 2026-12-24: website design pass (owner request)
- [x] Type now matches the apps (Sora headings, Figtree text); off-palette greys and blues and uppercase labels removed.
- [x] Home: new hero with sample help card and marigold toran, search visible with a headline on phones, popular shortcuts, "How help works" list, dark help-card band with Google Play and App Store links.
- [x] Fixed: footer Electricians / Plumbers / Tutors links opened a 404; category card text ran to 6 lines; category colours differed between pages; every sub-category page listed the whole catalogue.
- [x] Search: one toolbar, readable cards (area, distance, likes and saves on their own lines). For professionals, Help, Blog, Login, Services and Profile pages tidied. Login opens on Email first (phone OTP has no live SMS provider yet).
- Checked: web typecheck and build; home, search, profile, sub-category and for-professionals at 375px and 1440px; login, blog, help and services at 1440px. Not checked: signed-in pages.
- Known: the live site still lists demo people (pravatar photos, "ID verified" badges).

## Admin portal redesign (2026-12-24)
- [x] New look in the app's own fonts and colours; menu grouped into People, Care, Catalogue, Money and Team; slide-over menu on phones
- [x] Overview starts with what is waiting (documents, reports, failed payments)
- [x] Menu and buttons follow each role exactly as the API allows it (checked in the browser as super admin and finance)
- [x] Blank columns fixed: review rating and writer, activity log admin and note; "Inactive" no longer shows green
- [x] Professional details in plain rows instead of raw data; link to the public profile
- [x] Activity log in plain words, filter by area and dates
- [x] Deleted accounts no longer sit in the verification queue or its count
- [x] API tests 82 passed; admin production build passed
- [ ] Known: a subscription of a deleted account still shows as active until the Razorpay autopay decision is made

## 2026-12-29 Company details and phone OTP prep
- DONE: Company details (FR Innovations Pvt Ltd, registered office, CIN, GSTIN) added to the shared legal pages (`packages/domain/src/legal.ts`: Terms, Privacy, Grievance) and the website footer. Typecheck web/mobile/api 0 errors; domain tests 29/29. Checked in the website preview. Not yet pushed. The app shows the new legal text only after the next app build.
- DONE: Grievance officer is Shaik Faazil Rayhaan, Founder and Director. REMAINING: Add a company phone number to the footer once there is one.
- REMAINING (owner): MSG91 + DLT registration, then three Render settings.
- NEXT: WhatsApp OTP with SMS fallback, after the Meta Business and WhatsApp number are ready.

## 2026-12-29 WhatsApp sign-in codes
- DONE: Phone sign-in codes go on WhatsApp first when it is set up, with automatic SMS fallback (`services/api/src/modules/auth/otp-delivery.ts`, `otp.ts`). The API returns `via`. The Android app says where the code went and offers "Send by SMS instead". Off by default (`WHATSAPP_OTP=off`), so nothing changes until it is configured. Tests: API 92/92 (10 new). Typecheck api/mobile/web/ios 0 errors. Checked both screens in the app preview.
- REMAINING (owner): MSG91 KYC is submitted and in review. Then: DLT registration, a WhatsApp Business number (new SIM), Meta Business verification, an approved WhatsApp authentication template. Then on Render set `WHATSAPP_OTP=msg91`, `MSG91_WA_NUMBER`, `MSG91_WA_TEMPLATE` (and the SMS values).
- KNOWN: The MSG91 WhatsApp request shape follows their bulk template API and must be checked with one real send once the template is approved. Local test DB was rebuilt in UTF-8 (the old one could not hold "₹").

## 2026-12-29 WhatsApp alerts
- DONE: WhatsApp alerts through MSG91, off by default (`WHATSAPP_ALERTS=off`). Code in `services/api/src/integrations/whatsapp.ts`, connected through `notifyUser`.
  - Which alerts: a new enquiry (to the professional), a reply (to the customer), plan updates (live, payment failed, hidden, ended) and the renewal reminder.
  - Limits: at most one alert per chat per 6 hours; only to verified phones; quiet hours respected unless the alert is important.
  - Messages are never repeated: the new `WhatsAppLog` table (migration `20261229120000_whatsapp_log`) records each alert, stores no phone number, and is wiped on account deletion.
  - Each person can switch WhatsApp off for Messages and for Payments in Notification settings.
  - Checks: API tests 98/98 (6 new); typecheck api/mobile/web/admin/ios 0 errors; the settings screen and "Send by SMS instead" checked in the app preview.
- DONE: Help card reminders. People with a verified phone and no published profile get a reminder on day 1, day 3 and day 7 after sign-up, at 11 AM IST: in-app, push and WhatsApp (template `help_finish_profile`, with a button to `helpbharath.com/pro/onboarding`). There are three at most, never two on the same day, and none after the profile is published. People can turn them off with the Account → WhatsApp switch. Tests 99/99. The settings screen was checked in the preview.
- REMAINING (owner): get four templates approved in MSG91 → WhatsApp: `help_new_enquiry`, `help_new_reply`, `help_plan_update` (Utility) and `help_finish_profile` (Meta may class this one as Marketing). The exact text is in `WHATSAPP_ALERTS`. Then set `WHATSAPP_ALERTS=msg91` on Render.
- DONE (see below): Android App Links.

## 2026-12-29 DigiLocker ID check, App Links, payments readiness
- DONE: ID check with DigiLocker for professionals (Cashfree Secure ID). Off by default (`DIGILOCKER=off`), so the live app shows "coming soon" and the existing ID upload.
  - Flow: My page → ID check → Verify with DigiLocker → DigiLocker consent → back to the app → "ID verified" when the Aadhaar name matches the profile name. A different name goes to the admin verification queue with the name on the Aadhaar, instead of failing.
  - Kept: only that the check passed, the last 4 Aadhaar digits and, for a mismatch, the name for the admin. No photo, address or date of birth. New `IdCheck` table (migration `20261229150000_id_check`), wiped on account deletion.
  - Cost guard: 5 starts per professional per day; the Aadhaar is fetched only once per check (each fetch is billed).
  - Local testing: `DIGILOCKER=mock` shows a fake DigiLocker page (refused in production).
  - Checks: API tests 108/108 (9 new, including the Cashfree calls with a stubbed network); typecheck api/mobile/web/admin 0 errors; the whole flow checked in the app preview with the fake DigiLocker.
  - REMAINING (owner): Cashfree company bank account (step 4 of onboarding), then ask Cashfree to activate DigiLocker on the account. Then set on Render: `DIGILOCKER=cashfree`, `CASHFREE_ENV`, `CASHFREE_CLIENT_ID`, `CASHFREE_CLIENT_SECRET` (Secure ID keys). If Cashfree asks for IP whitelisting, Render's outbound IPs are needed.
  - KNOWN: Cashfree does not document which query values it adds to the return link; we put our own reference in it, so this does not matter. Check with one real sandbox run once keys exist.
- DONE: Android App Links for `helpbharath.com/pro/onboarding` (the WhatsApp help card button). `apps/web/public/.well-known/assetlinks.json` uses the Play app-signing key from Play Console. The app opens the work card form at that link. Works from the next app build.
- DONE: Payments go-live check. The Razorpay code is ready (signature-checked, duplicate-safe webhook; tests pass). REMAINING (owner): finish Razorpay KYC (MOA and AOA from the CA, then the bank account). Then on Render set `PAYMENTS_MODE=razorpay`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`. In Razorpay → Webhooks add `https://help-app-mk0l.onrender.com/api/v1/payments/webhooks/razorpay` with all `subscription.*` events and `payment.failed`.
- Local dev database: the old `help` database (WIN1252) could not take the price migration, so local now uses a new UTF-8 `help_dev` (migrated and seeded). The old one was left untouched.

## 2026-12-29 Store releases
- DONE: Android build 8 (0.1.0) uploaded to Play Console, closed testing track "help closed testing", 100% rollout, sent for Google review. Over-the-air updates: Android channel `production` (runtime 0.1.0), iOS channel `production-ios` (runtime ios-1). Bump the app version when a change adds native code, so older builds never get an update they cannot run.
- DONE: iOS 1.0.1 (build 8) with the black/orange icon and the company details on the legal pages, submitted for App Review. Build 7 (1.0.0) was rejected by Apple because 1.0.0 is already live; ignore it.
- KNOWN: Android uploads need a manual drag in Play Console (77 MB is over the browser tools' 10 MB limit). A Google service-account key for `eas submit` would make this automatic.
