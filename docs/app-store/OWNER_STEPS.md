# iOS launch: what you need to do

The code is ready in `apps/ios`, a separate iPhone app inside the same repo. It uses the same server, database and shared packages as Android. You don't need a Mac: EAS builds in the cloud.

## A. Accounts (one time)

1. **Apple Developer Program** (₹8,700/year): https://developer.apple.com/programs/enroll/ . An individual account is fine; an organisation account needs a D-U-N-S number. Approval takes 1–2 days.
2. Note your **Team ID** (Membership details page).

## B. Server settings (Render → help-api → Environment)

Add these, then redeploy (the database migration runs on boot):

| Key | Value |
|---|---|
| `APPLE_CLIENT_IDS` | `com.helpbharath.app` |
| `APPLE_TEAM_ID` | your Team ID |
| `APPLE_KEY_ID` | from step C3 |
| `APPLE_PRIVATE_KEY_B64` | from step C3 (base64 of the .p8 file) |

Sign in with Apple works with just `APPLE_CLIENT_IDS`. The other three let the server revoke the Apple login when someone deletes their account; Apple expects that.

## C. Apple Developer website (Certificates, IDs & Profiles)

1. **Identifiers → +** → App IDs → App → Bundle ID `com.helpbharath.app`, description "help". Tick **Sign in with Apple** and **Push Notifications**. (EAS can also do this for you in step E.)
2. **Keys → +** → name "help push" → tick **Apple Push Notifications service (APNs)** → download the `.p8`. You'll give it to EAS in step E.
3. **Keys → +** → name "help sign in" → tick **Sign in with Apple** → Configure → choose `com.helpbharath.app` → download the `.p8`. Note the **Key ID**. Base64 it for Render:
   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\path\AuthKey_XXXX.p8"))
   ```
   Keep both .p8 files safe: Apple lets you download them only once.

## D. App Store Connect

1. https://appstoreconnect.apple.com → Apps → **+ New App** → iOS, name `help – Local Pros Near You`, language English (India), bundle ID `com.helpbharath.app`, SKU `help-ios-001`.
2. Open **App Information**, copy the **Apple ID** number and paste it into `apps/ios/eas.json` → `ascAppId`, and your Team ID into `appleTeamId`.

## E. Build and upload (from this PC)

```powershell
cd C:\help-app\apps\ios
```
```powershell
Remove-Item .env.local -ErrorAction SilentlyContinue
```
```powershell
npx eas-cli build -p ios --profile production
```
EAS asks you to sign in with your Apple ID and creates the certificate and profile. When it asks about **push notifications**, say yes and give it the APNs key from C2. Build time is about 15–25 minutes.

```powershell
npx eas-cli submit -p ios --latest
```
This uploads the build to App Store Connect / TestFlight.

## F. Test on your iPhone (TestFlight)

1. App Store Connect → TestFlight → add yourself as an internal tester → install **TestFlight** on your iPhone → install help.
2. Check: Continue with Apple, Continue with email, location prompt, search, a profile, chat, notifications (send yourself a chat from another account), professional setup → Finish setup, Certificates and awards, Delete account (use a test account).

## G. Submit for review

Fill in the listing from `LISTING.md`, the answers from `APP_STORE_CONNECT_ANSWERS.md`, and upload `screenshots/6.9-inch_1320x2868/` (all 7). Choose the TestFlight build → **Add for Review** → Submit. Review usually takes 1–3 days.

## Optional: Google sign-in on iPhone

Not needed for launch: Apple and email sign-in are enough. To add Google later:
1. Google Cloud Console → Credentials → Create OAuth client → **iOS**, bundle ID `com.helpbharath.app`.
2. Copy its "iOS URL scheme" (`com.googleusercontent.apps.…`) and add an EAS environment variable `GOOGLE_IOS_URL_SCHEME` with that value (expo.dev → project → Environment variables).
3. Add the new iOS client ID to `GOOGLE_CLIENT_IDS` on Render.
4. Build again. The Google button then appears automatically.

## Things to know

- **No payments in the iOS app** (Apple's rules). Professionals who signed up on iPhone get a complete profile, but it only shows in search once their account has an active plan, bought on the website or Android. The app doesn't say where to buy, because Apple rejects that.
- **Phone-number sign-in is hidden on iOS** because SMS codes aren't live in production yet.
- **Two apps to maintain:** a new feature added to `apps/mobile` must also be copied to `apps/ios`.
