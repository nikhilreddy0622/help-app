# Implementation checklist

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
