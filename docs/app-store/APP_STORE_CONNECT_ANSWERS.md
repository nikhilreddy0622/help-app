# App Store Connect: answers for each section

## 1. App Privacy (privacy "nutrition label")

**Privacy Policy URL:** `https://www.helpbharath.com/legal/privacy`

"Do you or your third-party partners collect data from this app?" → **Yes**

For every data type below, answer: **Linked to the user: Yes**, **Used for tracking: No**.

| Category | Data type | Purposes to tick |
|---|---|---|
| Contact Info | Name | App Functionality |
| Contact Info | Email Address | App Functionality |
| Contact Info | Phone Number | App Functionality (professionals' public contact number, optional) |
| Location | Coarse Location | App Functionality |
| Location | Precise Location | App Functionality (professionals set their work area) |
| User Content | Photos or Videos | App Functionality |
| User Content | Emails or Text Messages | App Functionality (in-app chat) |
| User Content | Other User Content | App Functionality (reviews, certificates, support tickets) |
| Identifiers | User ID | App Functionality |
| Identifiers | Device ID | App Functionality (push notification token) |
| Usage Data | Product Interaction | App Functionality, Analytics (profile views shown to professionals) |

Do **not** tick: Health, Financial Info, Purchases, Contacts, Browsing History, Search History, Sensitive Info, Diagnostics, Advertising Data. There are no ads, no tracking and no third-party analytics SDKs.

## 2. Age Rating questionnaire

| Question | Answer |
|---|---|
| Violence (cartoon / realistic / graphic) | None |
| Sexual content / nudity | None |
| Profanity or crude humour | None |
| Alcohol, tobacco, drugs | None |
| Horror / fear themes | None |
| Medical or treatment information | None |
| Simulated gambling / contests | None |
| Unrestricted web access | No |
| User-generated content | **Yes** |
| Messaging and chat | **Yes** |
| Moderation (reporting, blocking) | **Yes**: users can report and block other users and profiles; reports go to the admin team |
| Parental controls / age assurance | No |
| Advertising | No |

Apple works out the rating from these answers. Expect **13+** because of chat. That's fine.

## 3. App Review Information

- **Sign-in required:** Yes (for chat and professional features; browsing works without signing in)
- **Demo account:** leave **username/password empty** and tick nothing. Explain in the notes below; Sign in with Apple works for the reviewer.
- **Contact:** your name, phone and `support@helpbharath.com`

**Notes (paste this):**
```
Thank you for reviewing help, a local services directory for India.

SIGN IN
Browsing and searching professionals works without an account. To chat, save or review, open the Profile tab > Sign in and choose "Continue with Apple" (recommended) or "Continue with email" (a 6-digit code is emailed to any address).

PROFESSIONAL FEATURES
After signing in: Profile tab > "Register as a professional", complete the 4 short steps, then tap "Finish setup". Then try the Dashboard (status), "Certificates and awards", and Settings.

PAYMENTS
The iOS app does not sell anything and contains no purchase flow, prices or links to buy. Customers use help for free. Some professionals have a listing plan bought outside the app; the iOS app only shows whether it is active (Guideline 3.1.3(b), Multiplatform Services).

USER-GENERATED CONTENT
In any chat, tap the ... button (top right) to report the chat or block the other person. A professional's profile can also be reported or blocked from the ... menu on the profile. Reports are reviewed by our team within 24 hours.

ACCOUNT DELETION
Profile > Privacy and data > Delete account (also available at https://www.helpbharath.com/delete-account). Deleting an account also revokes Sign in with Apple.

Location is used only while the app is open, to show nearby professionals.
```

## 4. Export compliance

Already answered in the build (`ITSAppUsesNonExemptEncryption = false`): the app uses only standard HTTPS. If asked: **"None of the algorithms mentioned above"** / no proprietary encryption.

## 5. Content Rights

"Does your app contain, show, or access third-party content?" → **No**

## 6. Advertising Identifier (IDFA)

"Does this app use the Advertising Identifier?" → **No**. No App Tracking Transparency prompt is needed.

## 7. Sign in with Apple

Turned on in the build (`usesAppleSignIn: true`). EAS adds the capability to the App ID automatically when it creates the certificates.
