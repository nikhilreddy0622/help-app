import { Prisma } from '@prisma/client';
import { env } from '../config/env';
import { retryEmails } from '../integrations/email';
import { notifySafe } from '../integrations/notify';
import { logger, prisma } from '../lib/core';
import { seal, SEALED } from '../lib/seal';
import { refreshDiscoverability } from '../modules/providers/entitlement';
import { applyStatus, reconcileOne } from '../modules/subscriptions/service';
import { ensureListener, stopRealtime } from '../realtime/bus';

const HOUR = 3_600_000;

/** Wraps a job body so one failure is logged and never crashes the process. */
async function safely(name: string, fn: () => Promise<unknown>) {
  try {
    const r = await fn();
    logger.info({ job: name, result: r }, 'job done');
    return r;
  } catch (e) {
    logger.error({ err: e, job: name }, 'job failed');
    return undefined;
  }
}

async function each<T>(items: T[], fn: (i: T) => Promise<unknown>, label: string) {
  let n = 0;
  for (const i of items) {
    try {
      await fn(i);
      n++;
    } catch (e) {
      logger.error({ err: e, label }, 'job item failed');
    }
  }
  return n;
}

/** Hourly: grace expiry, stale period ends, cancelled-expired, stuck PENDING. */
export async function subscriptionSweep(now = new Date()) {
  const grace = env.SUBSCRIPTION_GRACE_DAYS * 86_400_000;
  const pastDue = await prisma.subscription.findMany({ where: { status: 'PAST_DUE', pastDueSince: { lt: new Date(now.getTime() - grace) } }, select: { providerId: true } });
  const a = await each(pastDue, (s) => refreshDiscoverability(s.providerId), 'past-due');
  const active = await prisma.subscription.findMany({ where: { status: 'ACTIVE', currentPeriodEnd: { lt: new Date(now.getTime() - grace) } }, select: { id: true } });
  const b = await each(active, (s) => reconcileOne(s.id), 'active-overdue');
  const cancelled = await prisma.subscription.findMany({ where: { status: 'CANCELLED', currentPeriodEnd: { lt: now } }, select: { id: true } });
  const c = await each(cancelled, (s) => applyStatus(s.id, 'EXPIRED', 'job'), 'cancelled-expire');
  const pending = await prisma.subscription.findMany({ where: { status: 'PENDING', updatedAt: { lt: new Date(now.getTime() - 15 * 60_000) } }, select: { id: true } });
  const d = await each(pending, (s) => reconcileOne(s.id), 'pending-reconcile');
  return { pastDue: a, activeOverdue: b, cancelledExpired: c, pendingReconciled: d };
}

/** Hourly: Busy/Away whose end time passed returns to Available (same rule as the domain effectivePresence). */
export async function statusAutoReturn(now = new Date()) {
  const rows = await prisma.providerProfile.findMany({
    where: { presenceStatus: { not: 'AVAILABLE' }, statusUntil: { lte: now }, deletedAt: null },
    select: { id: true, userId: true },
  });
  return each(rows, async (p) => {
    const { count } = await prisma.providerProfile.updateMany({
      where: { id: p.id, presenceStatus: { not: 'AVAILABLE' }, statusUntil: { lte: now } },
      data: { presenceStatus: 'AVAILABLE', statusMessage: null, statusUntil: null },
    });
    if (count) {
      await notifySafe(p.userId, {
        type: 'STATUS_AUTO_RETURN', category: 'STATUS', title: "You're shown as Available again",
        body: 'Your Busy/Away time ended. Tap to change your status.', link: '/provider/status',
      });
    }
  }, 'status-auto-return');
}

/** Daily 9 AM IST: nudge visible providers whose status is older than 24h. Push/in-app only (no email). */
export async function statusNudges(now = new Date()) {
  const rows = await prisma.providerProfile.findMany({
    where: {
      status: 'PUBLISHED', isDiscoverable: true, isPaused: false, deletedAt: null,
      OR: [{ statusUpdatedAt: null }, { statusUpdatedAt: { lt: new Date(now.getTime() - 24 * HOUR) } }],
    },
    select: { userId: true, id: true },
    take: 1000,
  });
  return each(rows, (p) =>
    notifySafe(p.userId, {
      type: 'STATUS_NUDGE', category: 'STATUS', title: 'Are you available today?',
      body: 'Confirm your status so customers know when to reach you.', link: '/provider/status', data: { providerId: p.id },
    }), 'status-nudge');
}

/** Renewal reminder 3 days before the period ends (deduped per subscription+period). */
export async function renewalReminders(now = new Date()) {
  const subs = await prisma.subscription.findMany({
    where: { status: 'ACTIVE', cancelAtPeriodEnd: false, currentPeriodEnd: { gt: now, lte: new Date(now.getTime() + 3 * 86_400_000) } },
    include: { provider: { select: { userId: true } }, plan: true },
  });
  return each(subs, (s) =>
    notifySafe(s.provider.userId, {
      type: 'RENEWAL_REMINDER', category: 'PAYMENTS', title: 'Your plan renews soon',
      body: `Your ${s.plan.name} plan renews on ${s.currentPeriodEnd!.toDateString()}.`,
      link: '/provider/subscription', data: { subscriptionId: s.id },
      email: { template: 'renewal-reminder', dedupeKey: `renewal-reminder:${s.id}:${s.currentPeriodEnd!.toISOString().slice(0, 10)}` },
      whatsapp: { alert: 'plan_update', vars: [`${s.plan.name} plan renews on ${s.currentPeriodEnd!.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })}`], dedupeKey: `renewal-reminder:${s.id}:${s.currentPeriodEnd!.toISOString().slice(0, 10)}` },
    }), 'renewal');
}

/**
 * One tick per hour, in this process. pg-boss polled Postgres every few seconds, which kept the Neon
 * database awake 24/7 (about 180 compute hours a month). An hourly tick wakes it for a few minutes
 * an hour at most. Runs in one API instance (RUN_JOBS=false on any extra instance).
 * Status nudges are gone with the Available/Busy/Away feature.
 */
let timer: NodeJS.Timeout | null = null;
let ticking = false;

function istHour(now: Date) {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hour12: false }).format(now));
}

/** Used-up sign-in codes and reset tokens are of no use after a day. */
export async function purgeCodes(now = new Date()) {
  const old = { expiresAt: { lt: new Date(now.getTime() - 24 * HOUR) } };
  const [otp, admin, resets] = await Promise.all([
    prisma.otpChallenge.deleteMany({ where: old }), prisma.adminCode.deleteMany({ where: old }), prisma.adminPasswordReset.deleteMany({ where: old }),
  ]);
  await prisma.emailLog.updateMany({ where: { template: { in: ['otp-code', 'admin-password-reset'] }, createdAt: { lt: old.expiresAt.lt } }, data: { vars: Prisma.DbNull } });
  return { otp: otp.count, admin: admin.count, resets: resets.count };
}

/** Encrypts private fields saved before encryption existed. Finds nothing once they are all done. */
export async function sealOldFields(take = 200) {
  const plain = { not: { startsWith: SEALED }, notIn: [''] };
  const [pros, ids] = await Promise.all([
    prisma.providerProfile.findMany({ where: { licenceNumber: plain }, select: { id: true, licenceNumber: true }, take }),
    prisma.authIdentity.findMany({ where: { appleRefreshToken: plain }, select: { id: true, appleRefreshToken: true }, take }),
  ]);
  for (const p of pros) await prisma.providerProfile.updateMany({ where: { id: p.id, licenceNumber: p.licenceNumber }, data: { licenceNumber: seal(p.licenceNumber!) } });
  for (const i of ids) await prisma.authIdentity.updateMany({ where: { id: i.id, appleRefreshToken: i.appleRefreshToken }, data: { appleRefreshToken: seal(i.appleRefreshToken!) } });
  return { licences: pros.length, apple: ids.length };
}

/** Days after sign-up when someone without a finished profile gets a reminder. Three at most, then we stop. */
export const PROFILE_REMINDER_DAYS = [1, 3, 7] as const;

/**
 * Daily at 11 AM IST: remind people who signed up with a verified phone but have no
 * published profile to create their help card. In-app + push + WhatsApp (if they allow it).
 */
export async function profileReminders(now = new Date()) {
  let total = 0;
  for (const day of PROFILE_REMINDER_DAYS) {
    const from = new Date(now.getTime() - (day + 1) * 24 * HOUR);
    const to = new Date(now.getTime() - day * 24 * HOUR);
    const users = await prisma.user.findMany({
      where: {
        createdAt: { gt: from, lte: to }, phoneVerified: true, deletedAt: null,
        OR: [{ provider: null }, { provider: { status: 'DRAFT' } }],
        // A restart during the 11 AM hour must not send a second reminder the same day.
        notifications: { none: { type: 'FINISH_PROFILE', createdAt: { gt: new Date(now.getTime() - 20 * HOUR) } } },
      },
      select: { id: true, name: true, provider: { select: { id: true } } },
      take: 2000,
    });
    total += users.length;
    await each(users, (u) => notifySafe(u.id, {
      type: 'FINISH_PROFILE', category: 'ACCOUNT',
      title: u.provider ? 'Finish your help card' : 'Create your help card',
      body: 'Add your work, a photo and your area so people near you can find you.',
      link: '/onboarding',
      push: true,
      whatsapp: { alert: 'finish_profile', vars: [u.name?.split(' ')[0] || 'there'], dedupeKey: `finish-profile:${u.id}:${day}` },
    }), `profile-reminder-${day}`);
  }
  return { reminded: total };
}

export async function hourlyTick(now = new Date()) {
  if (ticking) return;
  ticking = true;
  try {
    await safely('subscription-sweep', () => subscriptionSweep(now));
    await safely('status-auto-return', () => statusAutoReturn(now));
    await safely('email-retry', () => retryEmails());
    await safely('purge-codes', () => purgeCodes(now));
    await safely('seal-old-fields', () => sealOldFields());
    if (istHour(now) === 9) await safely('renewal-reminders', () => renewalReminders());
    if (istHour(now) === 11) await safely('profile-reminders', () => profileReminders(now));
  } catch (e) {
    logger.error({ err: e }, 'hourly tick failed');
  } finally {
    ticking = false;
  }
}

export async function startJobs(): Promise<void> {
  await ensureListener();
  if (timer) return;
  // First run a minute after boot, then at the top of every hour.
  setTimeout(() => void hourlyTick(), 60_000).unref();
  const msToNextHour = HOUR - (Date.now() % HOUR) + 5_000;
  setTimeout(() => {
    void hourlyTick();
    timer = setInterval(() => void hourlyTick(), HOUR);
    timer.unref();
  }, msToNextHour).unref();
  logger.info('background jobs scheduled (hourly)');
}

export async function stopJobs(): Promise<void> {
  await stopRealtime().catch(() => undefined);
  if (timer) clearInterval(timer);
  timer = null;
}
