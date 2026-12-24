# Security audit: 20 checks (2026-12-24)

Branch `security-audit-20`. Tests: `services/api/test/security.test.ts` and `web-security.test.ts`.
Worst thing found: text in a public profile could run code in visitors' browsers on the website (check 11). It is on the live site until this branch is deployed.

| # | Check | Result | What was done / what is left |
|---|---|---|---|
| 1 | Passwords, lockout | Fixed | Only admins have passwords: bcrypt 12 (older ones upgrade at sign-in), locked 15 min after 8 wrong tries, plus 10 per IP. A stranger who knows an admin's email can cause that lock; resetting the password clears it |
| 2 | Sessions | Fixed | User tokens 15 min with rotation; two uses of one refresh token at the same moment now end the session. Admin sessions can now be ended on the server. An unproven email can no longer capture its real owner's account |
| 3 | Password reset | Was OK | Single use, 30 min, hashed, same answer for everyone, limited. Now also clears a lockout, and the link is wiped from the email log |
| 4 | Admin second step | Fixed | Optional emailed code: hashed, 5 min, 5 tries. **Each admin must turn it on** (Security page). Depends on working email |
| 5 | Every route protected | Was OK | A test now walks every route and fails if one is neither protected nor on the public list. One app, no tenants |
| 6 | Own records only | Was OK | Tests added for chats, tickets, notifications, services, export and private profile fields |
| 7 | HTTPS only | Fixed | HSTS 2 years on API, website and admin; plain HTTP redirected, or refused when it carries data |
| 8 | Private fields, logs | Fixed | Licence numbers and Apple tokens encrypted (old ones by an hourly job); Aadhaar is only last 4 + keyed hash; logs hide passwords, tokens, codes, email, phone and search text; payer contact not stored |
| 9 | Backups | Needs a person | Steps and row-count script written (`BACKUP_RESTORE.md`). The script was tested on local databases; **a real restore has not been done** |
| 10 | Deletion | Fixed | One erasure for the app, website and admin. A test fills an account, deletes it and searches every table for traces. Left: running Razorpay autopay is not cancelled by deletion; payment records kept by law |
| 11 | SQL injection, XSS | Fixed | No string-built queries. Website: profile text could close the data script and run code; fixed. Links must be http(s) |
| 12 | Uploads | Fixed | Allowed formats are signed, so Cloudinary refuses anything else after reading the file; the local route checks the first bytes. Size on Cloudinary is checked in the app only: set a limit in the Cloudinary console too |
| 13 | Rate limits | Fixed | All were present; refresh now has its own larger limit so people behind one mobile address are not signed out. Counts are per server: fine with one, needs a shared store with two or more |
| 14 | Security headers | Fixed | Content-Security-Policy on website and admin, checked in a browser with maps, Google and Razorpay scripts. A real payment and Google sign-in were not completed under it. `render.yaml` headers apply only if the site is linked to the Blueprint |
| 15 | Secrets in bundles | Was OK | Only public values. No secrets in the repo or its history. The Firebase Android key is public by design: restrict it in Google Cloud |
| 16 | Token storage | Remaining risk | Phones: secure storage. Admin: gone when the tab closes. Website: localStorage, readable by any script that gets in; checks 11 and 14 now guard that. Better later: httpOnly cookie |
| 17 | Packages | Fixed in part | 2 critical and 18 high down to 0 and 4. See below |
| 18 | Activity log | Fixed | Added admin sign-in, sign-out, lockout, code lock, second step on/off and erase |
| 19 | Error messages | Was OK | Tests added: production shows only "Something went wrong" |
| 20 | Monitoring | Fixed | `/health`, `/health/db`; lockouts and limits logged as warnings; setup in `MONITORING.md`. **Alerts still need an account** |

## Packages left (high)
| Package | Why it stays |
|---|---|
| zod 3 | Fix is a major version used in every form and route. Risk is low: requests are capped at 1 MB and rate limited |
| react-router 6 | Fix is version 7. The slow case (many slashes) is now turned away before the router on the website |
| domutils (2) | Inside react-native-svg on phones; only reads our own icons |

17 moderate and 1 low are mostly build tools. Check again monthly: `npx pnpm@10.28.2 audit --prod`.

## When this goes live
- Merge order: the API first (its database change only adds columns and tables), then the website and admin.
- Installed apps keep working: no app change or store build is needed.
- Every admin signs in once more.

## By hand
1. Decide what happens to a running Razorpay subscription when someone deletes their account (payment code was not changed).
2. Do the restore drill and check Neon's history window.
3. Set up the uptime alerts.
4. Turn on the sign-in code for every admin. The owner's password also lives in Render (`ADMIN_PASSWORD`): change it there, or it is set back at the next restart.
5. Save `JWT_REFRESH_SECRET` in a password manager. It now also protects encrypted fields.
6. Cloudinary: set a maximum upload size. Google Cloud: restrict the Android key.
7. After deploying, try one Google sign-in, one photo upload and one test payment on the website.
