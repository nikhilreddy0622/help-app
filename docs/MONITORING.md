# Monitoring

## Uptime alerts (10 minutes, free)
Use UptimeRobot, Better Stack or similar. Send alerts to email and phone.

| Check | Address | Every | Alert when |
|---|---|---|---|
| API | `https://help-app-mk0l.onrender.com/health` | 5 min | not 200, twice in a row |
| Website | `https://www.helpbharath.com/` | 5 min | not 200, twice in a row |
| Database | `https://help-app-mk0l.onrender.com/health/db` | 1 hour | not 200 |

Do not check `/health/db` more often: every call wakes the database and uses paid compute time.

Render > help-api > Settings > Notifications: turn on "deploy failed" and "service unhealthy".

## Warnings worth reading (Render > help-api > Logs, search the words)
| Log text | Meaning | What to do |
|---|---|---|
| `rate limit hit` | One address or person sent too much; `limiter` says where | A few are normal. Many on `admin-login` or `sign-in`: someone is guessing |
| `admin account locked` | 8 wrong admin passwords | Ask that person. If it was not them, change the password and turn on the sign-in code |
| `admin code locked` | 5 wrong codes: **the password was right** | Change that password now |
| `sign-in code locked` | 5 wrong codes for an app user | Normal now and then |
| `old refresh token reused` | A copied or replayed session was stopped | Many for one user: tell them to check their devices |
| `could not delete uploaded files` | Photos of a deleted account are still in Cloudinary | Delete the folder `help/<userId>` by hand |
| `unhandled error` | A bug; the user only saw "Something went wrong" | Fix it |

Admin > Audit logs shows admin sign-ins, sign-outs, lockouts, sign-in-code changes, and every change to people, plans, payments and settings.
