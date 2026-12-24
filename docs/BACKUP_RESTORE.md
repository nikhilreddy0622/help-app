# Backup and restore

The database is Neon Postgres. Neon keeps a history of every change, so you can go back to any moment inside the
history window. There is no separate nightly copy unless you make one (step B).

**Check now:** Neon console > project > Settings > "History retention" (also called restore window). Free plans keep only
a few hours. Before real payments start, use a plan with at least 7 days.

## A. Restore drill (do this once, then every 3 months)
This never touches the live database.
1. Neon console > Branches > **New branch**. Parent: `production`. Choose "From a past time" and pick 1 hour ago.
2. Name it `restore-drill-<date>`. Create it and copy its **direct** connection string.
3. On your computer, in the project folder (PowerShell), compare it with the live database. The script only reads.
   ```powershell
   $env:ORIGINAL_URL = "<live direct url>"; $env:RESTORED_URL = "<drill branch url>"; $env:ALLOWED_LOSS = "50"; node infrastructure/database/compare-row-counts.mjs
   ```
4. Every row should say `ok`. `ALLOWED_LOSS` allows for rows added in the last hour. `CHECK` means a table is missing or short.
5. Open a few rows in the Neon SQL editor (`User`, `ProviderProfile`, `Subscription`, `Payment`) and check they look right.
6. Delete the drill branch. Close the PowerShell window so the addresses are forgotten.
7. Write the date and result in the table below.

## B. Extra copy outside Neon (monthly, and before big changes)
```powershell
pg_dump --format=custom --no-owner --file "help-backup.dump" "<live direct url>"
```
It holds personal data: keep it encrypted, off shared folders, and delete copies older than 3 months.
To restore: `pg_restore --no-owner --dbname "<empty database url>" help-backup.dump`, then run the compare script.

## C. Real emergency (data lost or damaged)
1. Render > help-api > **Suspend**, so nothing new is written.
2. Note the time just before the damage.
3. Neon > Branches > New branch from that time. Run the compare script against the live database and look at what differs.
4. If it is right, Render > help-api > Environment: set `DATABASE_URL` (pooled) and `DIRECT_URL` (direct) to the new branch. Resume.
5. Check `/health/db`, sign in, open one profile and one chat.
6. Razorpay: Admin > Subscriptions > Reconcile, so payments made after the restore point are picked up again.
7. **Deletions made after the restore point come back.** Look at accounts deleted since then (Admin > Audit logs, action
   `USER_ERASE`; in-app deletions from the old branch, `User.status = DELETED`) and erase them again.
8. Keep the damaged branch for a week before deleting it.

The restore needs the same `JWT_REFRESH_SECRET` (and `DATA_ENCRYPTION_KEY`, if set), or licence numbers cannot be read.
Keep both in a password manager. Photos live in Cloudinary and are not part of a database restore.

## Drill log
| Date | Restore point | Result | By |
|---|---|---|---|
| not done yet | | | |
