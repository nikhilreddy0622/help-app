import { Router, type Request } from 'express';
import { categoriesCache } from '../discovery/routes';
import bcrypt from 'bcryptjs';
import { limiter } from '../../lib/limiter';
import { adminEvent, checkAdminPassword, consumeAdminCode, endAdminSessions, hashPassword, openAdminSession, sendAdminCode } from './auth';
import { deleteAccount } from '../users/service';
import { z } from 'zod';
import type { AdminAnalytics, AdminMe, AdminOverview, AdminRow } from '@help/api-client';
import {
  AdminChangePasswordSchema, AdminCodeSchema, AdminDecisionSchema, AdminForgotSchema, AdminResetSchema, AdminRole, AdminUserStatusSchema, CategorySchema, PlanSchema, SectorRequestResolveSchema, cursorQuery,
} from '@help/validation';
import { Prisma } from '@prisma/client';
import { stateCodeFromPin, stateName } from '@help/domain';
import { prisma, randomToken, sha256 } from '../../lib/core';
import { env } from '../../config/env';
import { queueEmail } from '../../integrations/email';
import { adminTicketRoutes } from '../support/admin';
import { AppError, ah, conflict, created, notFound, ok, parse, unauthorized } from '../../lib/http';
import { requireAdmin } from '../../middleware/auth';
import { refreshDiscoverability } from '../providers/entitlement';
import { recompute } from '../providers/service';
import { recalcRating } from '../reviews/routes';
import { reconcileOne } from '../subscriptions/service';

export const adminRouter = Router();

// ---------- helpers ----------
const iso = (d: Date | null | undefined) => d?.toISOString() ?? null;
const listQuery = cursorQuery.extend({ limit: z.coerce.number().int().min(1).max(100).default(25), q: z.string().trim().max(100).optional(), status: z.string().max(40).optional() });

async function audit(req: Request, action: string, targetType: string, targetId: string | null, before?: unknown, after?: unknown) {
  await prisma.auditLog.create({
    data: {
      adminId: req.admin!.id, action, targetType, targetId,
      before: (before ?? undefined) as Prisma.InputJsonValue | undefined,
      after: (after ?? undefined) as Prisma.InputJsonValue | undefined,
      ip: req.ip,
    },
  });
}

/** Cursor-paginate any Prisma delegate list; `map` flattens a row into an AdminRow. */
async function paged<T extends { id: string }>(req: Request, res: import('express').Response, find: (a: { take: number; skip?: number; cursor?: { id: string } }) => Promise<T[]>, map: (r: T) => AdminRow, limit: number, cursor?: string) {
  const rows = await find({ take: limit + 1, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}) });
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  ok(res, items.map(map), { nextCursor: hasMore ? items[items.length - 1]!.id : null });
}

const adminMe = (a: { id: string; email: string; name: string; role: string; twoFactorEnabled: boolean }): AdminMe => ({ id: a.id, email: a.email, name: a.name, role: a.role as AdminMe['role'], twoFactorEnabled: a.twoFactorEnabled });

// ---------- auth ----------
const loginLimiter = limiter({ name: 'admin-login', windowMs: 15 * 60_000, limit: 10 });
const codeLimiter = limiter({ name: 'admin-code', windowMs: 15 * 60_000, limit: 20 });

adminRouter.post('/auth/login', loginLimiter, ah(async (req, res) => {
  const { email, password } = parse(z.object({ email: z.string().email(), password: z.string().min(1).max(200) }), req.body);
  const admin = await checkAdminPassword(email, password, req.ip);
  if (admin.twoFactorEnabled) return ok(res, { twoFactorRequired: true, challengeId: await sendAdminCode(admin, 'LOGIN') });
  ok(res, { accessToken: await openAdminSession(admin, req), admin: adminMe(admin) });
}));

/** Second step: the code from the email finishes the sign-in. */
adminRouter.post('/auth/login/verify', codeLimiter, ah(async (req, res) => {
  const { challengeId, code } = parse(AdminCodeSchema, req.body);
  const admin = await consumeAdminCode(challengeId, code, 'LOGIN');
  ok(res, { accessToken: await openAdminSession(admin, req), admin: adminMe(admin) });
}));

adminRouter.post('/auth/logout', requireAdmin(), ah(async (req, res) => {
  await prisma.adminSession.update({ where: { id: req.admin!.sessionId }, data: { revokedAt: new Date() } });
  await adminEvent(req.admin!.id, 'ADMIN_SIGN_OUT', req.ip);
  ok(res, { loggedOut: true });
}));

/** Turning the second step on needs the password, then a code: that proves the email works before it can lock anyone out. */
adminRouter.post('/auth/two-factor/start', requireAdmin(), codeLimiter, ah(async (req, res) => {
  const { password } = parse(z.object({ password: z.string().min(1).max(200) }), req.body);
  const admin = await prisma.adminUser.findUniqueOrThrow({ where: { id: req.admin!.id } });
  if (!(await bcrypt.compare(password, admin.passwordHash))) throw new AppError(400, 'WRONG_PASSWORD', 'Current password is incorrect');
  ok(res, { challengeId: await sendAdminCode(admin, 'TWO_FACTOR_ON') });
}));
adminRouter.post('/auth/two-factor/confirm', requireAdmin(), codeLimiter, ah(async (req, res) => {
  const { challengeId, code } = parse(AdminCodeSchema, req.body);
  const admin = await consumeAdminCode(challengeId, code, 'TWO_FACTOR_ON', req.admin!.id);
  const upd = await prisma.adminUser.update({ where: { id: admin.id }, data: { twoFactorEnabled: true } });
  await prisma.adminSession.updateMany({ where: { adminId: admin.id, revokedAt: null, id: { not: req.admin!.sessionId } }, data: { revokedAt: new Date() } });
  await audit(req, 'ADMIN_2FA_ON', 'AdminUser', admin.id);
  ok(res, adminMe(upd));
}));
adminRouter.post('/auth/two-factor/off', requireAdmin(), codeLimiter, ah(async (req, res) => {
  const { password } = parse(z.object({ password: z.string().min(1).max(200) }), req.body);
  const admin = await prisma.adminUser.findUniqueOrThrow({ where: { id: req.admin!.id } });
  if (!(await bcrypt.compare(password, admin.passwordHash))) throw new AppError(400, 'WRONG_PASSWORD', 'Current password is incorrect');
  const upd = await prisma.adminUser.update({ where: { id: admin.id }, data: { twoFactorEnabled: false } });
  await audit(req, 'ADMIN_2FA_OFF', 'AdminUser', admin.id);
  ok(res, adminMe(upd));
}));

const forgotLimiter = limiter({ name: 'admin-reset', windowMs: 15 * 60_000, limit: 5 });

/** Always answers ok (no account enumeration). Emails a single-use link valid for 30 minutes. */
adminRouter.post('/auth/forgot', forgotLimiter, ah(async (req, res) => {
  const { email } = parse(AdminForgotSchema, req.body);
  const admin = await prisma.adminUser.findUnique({ where: { email } });
  if (admin?.isActive) {
    const token = randomToken(32);
    await prisma.adminPasswordReset.create({ data: { adminId: admin.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 30 * 60_000) } });
    const resetUrl = `${env.ADMIN_WEB_URL}/reset-password?token=${token}`;
    await queueEmail({ to: admin.email, template: 'admin-password-reset', dedupeKey: `admin-reset:${sha256(token)}`, vars: { name: admin.name, resetUrl } }).catch(() => undefined);
    await prisma.auditLog.create({ data: { adminId: admin.id, action: 'ADMIN_PASSWORD_RESET_REQUESTED', targetType: 'AdminUser', targetId: admin.id, ip: req.ip } });
  }
  ok(res, { ok: true });
}));

adminRouter.post('/auth/reset', forgotLimiter, ah(async (req, res) => {
  const { token, password } = parse(AdminResetSchema, req.body);
  const hash = sha256(token);
  const row = await prisma.adminPasswordReset.findUnique({ where: { tokenHash: hash } });
  if (!row || row.usedAt || row.expiresAt < new Date()) throw new AppError(400, 'RESET_TOKEN_INVALID', 'This reset link is invalid or has expired');
  // Atomic single use.
  const { count } = await prisma.adminPasswordReset.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
  if (!count) throw new AppError(400, 'RESET_TOKEN_INVALID', 'This reset link is invalid or has expired');
  await prisma.adminUser.update({ where: { id: row.adminId }, data: { passwordHash: await hashPassword(password), passwordChangedAt: new Date(), failedLogins: 0, lockedUntil: null } });
  await endAdminSessions(row.adminId);
  await prisma.adminPasswordReset.updateMany({ where: { adminId: row.adminId, usedAt: null }, data: { usedAt: new Date() } });
  await prisma.auditLog.create({ data: { adminId: row.adminId, action: 'ADMIN_PASSWORD_RESET', targetType: 'AdminUser', targetId: row.adminId, ip: req.ip } });
  ok(res, { ok: true });
}));

adminRouter.post('/auth/change-password', requireAdmin(), ah(async (req, res) => {
  const { currentPassword, newPassword } = parse(AdminChangePasswordSchema, req.body);
  const admin = await prisma.adminUser.findUniqueOrThrow({ where: { id: req.admin!.id } });
  if (!(await bcrypt.compare(currentPassword, admin.passwordHash))) throw new AppError(400, 'WRONG_PASSWORD', 'Current password is incorrect');
  await prisma.adminUser.update({ where: { id: admin.id }, data: { passwordHash: await hashPassword(newPassword), passwordChangedAt: new Date() } });
  await endAdminSessions(admin.id);
  await audit(req, 'ADMIN_PASSWORD_CHANGE', 'AdminUser', admin.id);
  ok(res, { ok: true });
}));

adminRouter.get('/auth/me', requireAdmin(), ah(async (req, res) => {
  ok(res, adminMe(await prisma.adminUser.findUniqueOrThrow({ where: { id: req.admin!.id } })));
}));

// ---------- overview / analytics ----------
adminRouter.get('/overview', requireAdmin(), ah(async (_req, res) => {
  const d30 = new Date(Date.now() - 30 * 86_400_000);
  const d7 = new Date(Date.now() - 7 * 86_400_000);
  const [users, providers, published, activeSubs, chats30d, paused, openReports, pendingVerifications, failed, plans] = await Promise.all([
    prisma.user.count({ where: { status: { not: 'DELETED' } } }),
    prisma.providerProfile.count({ where: { deletedAt: null } }),
    prisma.providerProfile.count({ where: { status: 'PUBLISHED', deletedAt: null } }),
    prisma.subscription.count({ where: { status: 'ACTIVE' } }),
    prisma.conversation.count({ where: { createdAt: { gte: d30 } } }),
    prisma.providerProfile.count({ where: { isPaused: true, deletedAt: null } }),
    prisma.report.count({ where: { status: { in: ['OPEN', 'IN_REVIEW'] } } }),
    prisma.verification.count({ where: { status: 'PENDING', provider: { user: { status: { not: 'DELETED' } } } } }),
    prisma.payment.count({ where: { status: 'FAILED', createdAt: { gte: d7 } } }),
    prisma.subscription.findMany({ where: { status: 'ACTIVE' }, select: { plan: { select: { pricePaise: true, interval: true } } } }),
  ]);
  const mrrPaise = Math.round(plans.reduce((a, s) => a + (s.plan.interval === 'YEARLY' ? s.plan.pricePaise / 12 : s.plan.pricePaise), 0));
  const out: AdminOverview = { users, providers, publishedProviders: published, activeSubscriptions: activeSubs, mrrPaise, chats30d, pausedProviders: paused, openReports, pendingVerifications, failedPayments7d: failed };
  ok(res, out);
}));

adminRouter.get('/analytics', requireAdmin(), ah(async (req, res) => {
  const { days } = parse(z.object({ days: z.coerce.number().int().min(1).max(365).default(30) }), req.query);
  const since = new Date(Date.now() - days * 86_400_000);
  const [signups, chats, reveals, revenue, views, searches, contactsN, replied, reviewsN, top] = await Promise.all([
    prisma.$queryRaw<{ d: Date; n: bigint }[]>`SELECT date_trunc('day', "createdAt") d, count(*) n FROM "User" WHERE "createdAt" >= ${since} GROUP BY 1`,
    prisma.$queryRaw<{ d: Date; n: bigint }[]>`SELECT date_trunc('day', "createdAt") d, count(*) n FROM "ContactEvent" WHERE kind = 'CHAT_STARTED' AND "createdAt" >= ${since} GROUP BY 1`,
    prisma.$queryRaw<{ d: Date; n: bigint }[]>`SELECT date_trunc('day', "createdAt") d, count(*) n FROM "ContactEvent" WHERE kind = 'PHONE_REVEALED' AND "createdAt" >= ${since} GROUP BY 1`,
    prisma.$queryRaw<{ d: Date; n: bigint }[]>`SELECT date_trunc('day', "paidAt") d, COALESCE(sum("amountPaise"),0) n FROM "Payment" WHERE status = 'CAPTURED' AND "paidAt" >= ${since} GROUP BY 1`,
    prisma.providerDailyStat.aggregate({ where: { day: { gte: since } }, _sum: { views: true } }),
    prisma.recentSearch.count({ where: { createdAt: { gte: since } } }),
    prisma.contactEvent.count({ where: { createdAt: { gte: since }, kind: { in: ['CHAT_STARTED', 'PHONE_REVEALED'] } } }),
    prisma.conversation.count({ where: { createdAt: { gte: since }, providerFirstReplyAt: { not: null } } }),
    prisma.review.count({ where: { createdAt: { gte: since } } }),
    prisma.$queryRaw<{ name: string; providers: bigint; contacts: bigint }[]>`
      SELECT c.name,
        (SELECT count(*) FROM "ProviderProfile" p WHERE p."primaryCategoryId" = c.id AND p."isDiscoverable") AS providers,
        (SELECT count(*) FROM "ContactEvent" e JOIN "ProviderProfile" p ON p.id = e."providerId"
          WHERE p."primaryCategoryId" = c.id AND e."createdAt" >= ${since} AND e.kind IN ('CHAT_STARTED', 'PHONE_REVEALED')) AS contacts
      FROM "Category" c WHERE c."isActive" ORDER BY contacts DESC, providers DESC LIMIT 10`,
  ]);
  const key = (d: Date) => d.toISOString().slice(0, 10);
  const idx = (rows: { d: Date; n: bigint }[]) => new Map(rows.map((r) => [key(r.d), Number(r.n)]));
  const [s, c, v, r] = [idx(signups), idx(chats), idx(reveals), idx(revenue)];
  const series: AdminAnalytics['series'] = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = key(new Date(Date.now() - i * 86_400_000));
    series.push({ day, signups: s.get(day) ?? 0, chats: c.get(day) ?? 0, phoneReveals: v.get(day) ?? 0, revenuePaise: r.get(day) ?? 0 });
  }
  const out: AdminAnalytics = {
    series,
    funnel: { searches, profileViews: views._sum.views ?? 0, contacts: contactsN, chatsReplied: replied, reviews: reviewsN },
    topCategories: top.map((t) => ({ name: t.name, providers: Number(t.providers), contacts: Number(t.contacts) })),
  };
  ok(res, out);
}));

// ---------- users ----------
adminRouter.get('/users', requireAdmin('SUPPORT', 'OPERATIONS'), ah(async (req, res) => {
  const q = parse(listQuery.extend({ role: z.enum(['CUSTOMER', 'PROVIDER']).optional(), city: z.string().trim().max(80).optional() }), req.query);
  const where: Prisma.UserWhereInput = {
    ...(q.status ? { status: q.status as 'ACTIVE' } : { status: { not: 'DELETED' } }),
    ...(q.role === 'PROVIDER' ? { provider: { isNot: null } } : q.role === 'CUSTOMER' ? { provider: { is: null } } : {}),
    ...(q.city ? { OR: [{ city: { contains: q.city, mode: 'insensitive' } }, { provider: { city: { contains: q.city, mode: 'insensitive' } } }] } : {}),
    ...(q.q ? { AND: [{ OR: [{ id: q.q }, { email: { contains: q.q, mode: 'insensitive' } }, { name: { contains: q.q, mode: 'insensitive' } }, { phone: { contains: q.q } }, { provider: { displayName: { contains: q.q, mode: 'insensitive' } } }] }] } : {}),
  };
  await paged(req, res, (a) => prisma.user.findMany({
    where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    include: { provider: { select: { id: true, slug: true, city: true, locality: true, pinCode: true, workScope: true, workStates: true, status: true, primaryCategory: { select: { name: true } } } } }, ...a,
  }), (u) => {
    const p = u.provider;
    const st = p ? stateCodeFromPin(p.pinCode) : null;
    const place = p ? [p.locality, p.city, st ? stateName(st) : null].filter(Boolean).join(', ') : u.city;
    return {
      id: u.id, name: u.name, email: u.email, phone: u.phone, phoneVerified: u.phoneVerified, status: u.status, city: u.city,
      role: p ? 'Professional' : 'Customer', hasProvider: !!p, providerId: p?.id ?? null, providerSlug: p?.slug ?? null,
      work: p?.primaryCategory?.name ?? null, location: place || null, listing: p?.status ?? null,
      workArea: p ? (p.workScope === 'COUNTRY' ? 'All of India' : p.workScope === 'STATE' ? p.workStates.map(stateName).join(', ') : 'Local') : null,
      createdAt: iso(u.createdAt),
    };
  }, q.limit, q.cursor);
}));

adminRouter.post('/users/:id/status', requireAdmin('SUPPORT', 'OPERATIONS'), ah(async (req, res) => {
  const b = parse(AdminUserStatusSchema, req.body);
  const u = await prisma.user.findUnique({ where: { id: String(req.params.id) } });
  if (!u || u.status === 'DELETED') throw notFound('User');
  const upd = await prisma.user.update({ where: { id: u.id }, data: { status: b.status } });
  if (b.status === 'SUSPENDED') {
    await prisma.session.updateMany({ where: { userId: u.id, revokedAt: null }, data: { revokedAt: new Date() } });
    const p = await prisma.providerProfile.findUnique({ where: { userId: u.id }, select: { id: true } });
    if (p) await prisma.providerProfile.update({ where: { id: p.id }, data: { isDiscoverable: false } });
  } else {
    const p = await prisma.providerProfile.findUnique({ where: { userId: u.id }, select: { id: true } });
    if (p) await refreshDiscoverability(p.id);
  }
  await audit(req, 'USER_STATUS', 'User', u.id, { status: u.status }, { status: b.status, reason: b.reason });
  ok(res, { id: upd.id, name: upd.name, email: upd.email, status: upd.status });
}));

/** Erase a person's account and data for them (for example a deletion request by email). Cannot be undone. */
adminRouter.post('/users/:id/erase', requireAdmin(), ah(async (req, res) => {
  if (req.admin!.role !== 'SUPER_ADMIN') throw new AppError(403, 'FORBIDDEN', 'Super admin only');
  const { reason } = parse(z.object({ reason: z.string().trim().min(3).max(300), confirm: z.literal('ERASE') }), req.body);
  const u = await prisma.user.findUnique({ where: { id: String(req.params.id) }, select: { id: true, status: true } });
  if (!u || u.status === 'DELETED') throw notFound('User');
  await deleteAccount(u.id);
  await audit(req, 'USER_ERASE', 'User', u.id, undefined, { reason });
  ok(res, { erased: true });
}));

// ---------- providers ----------
const providerRow = (p: Prisma.ProviderProfileGetPayload<{ include: { user: { select: { email: true; phone: true } }; primaryCategory: { select: { name: true } }; subscriptions: { select: { status: true } } } }>): AdminRow => ({
  id: p.id, displayName: p.displayName, slug: p.slug, status: p.status, isDiscoverable: p.isDiscoverable, hiddenByAdmin: p.hiddenByAdmin,
  presence: p.presenceStatus, statusMessage: p.statusMessage, statusUntil: iso(p.statusUntil), statusUpdatedAt: iso(p.statusUpdatedAt), isPaused: p.isPaused,
  category: p.primaryCategory?.name ?? null, city: p.city, email: p.user.email, phone: p.user.phone, ratingAvg: p.ratingAvg, ratingCount: p.ratingCount,
  completeness: p.completeness, verificationLevel: p.verificationLevel, identityVerified: p.identityVerified, qualificationVerified: p.qualificationVerified,
  sponsoredUntil: iso(p.sponsoredUntil), createdAt: iso(p.createdAt), subscriptionStatus: p.subscriptions[0]?.status ?? null,
});
const providerAdminInclude = {
  user: { select: { email: true, phone: true } }, primaryCategory: { select: { name: true } },
  subscriptions: { select: { status: true }, orderBy: { createdAt: 'desc' }, take: 1 },
} satisfies Prisma.ProviderProfileInclude;
const boolQuery = z.enum(['true', 'false']).transform((v) => v === 'true').optional();
const SUB_STATUSES = ['INCOMPLETE', 'PENDING', 'ACTIVE', 'PAST_DUE', 'CANCELLED', 'EXPIRED', 'HALTED'] as const;

adminRouter.get('/providers', requireAdmin('OPERATIONS', 'SUPPORT', 'MODERATOR'), ah(async (req, res) => {
  const q = parse(listQuery.extend({ sponsored: boolQuery, discoverable: boolQuery, subscription: z.enum([...SUB_STATUSES, 'NONE']).optional() }), req.query);
  const where: Prisma.ProviderProfileWhereInput = {
    ...(q.status ? { status: q.status as 'DRAFT' } : {}),
    ...(q.sponsored === undefined ? {} : q.sponsored ? { sponsoredUntil: { gt: new Date() } } : { NOT: { sponsoredUntil: { gt: new Date() } } }),
    ...(q.discoverable === undefined ? {} : { isDiscoverable: q.discoverable }),
    ...(q.subscription ? { subscriptions: q.subscription === 'NONE' ? { none: {} } : { some: { status: q.subscription }, ...(q.subscription === 'ACTIVE' ? {} : { none: { status: 'ACTIVE' } }) } } : {}),
    ...(q.q ? { OR: [{ displayName: { contains: q.q, mode: 'insensitive' } }, { city: { contains: q.q, mode: 'insensitive' } }, { user: { email: { contains: q.q, mode: 'insensitive' } } }, { user: { phone: { contains: q.q } } }] } : {}),
  };
  await paged(req, res, (a) => prisma.providerProfile.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], include: providerAdminInclude, ...a }), providerRow, q.limit, q.cursor);
}));

adminRouter.get('/providers/:id', requireAdmin('OPERATIONS', 'SUPPORT', 'MODERATOR'), ah(async (req, res) => {
  const p = await prisma.providerProfile.findUnique({ where: { id: String(req.params.id) }, include: providerAdminInclude });
  if (!p) throw notFound('Provider');
  const [subs, verifs] = await Promise.all([
    prisma.subscription.findFirst({ where: { providerId: p.id }, orderBy: { createdAt: 'desc' }, include: { plan: true } }),
    prisma.verification.count({ where: { providerId: p.id, status: 'PENDING' } }),
  ]);
  ok(res, { ...providerRow(p), headline: p.headline, bio: p.bio, subscriptionStatus: subs?.status ?? null, planCode: subs?.plan.code ?? null, pendingVerifications: verifs });
}));

adminRouter.post('/providers/:id/visibility', requireAdmin('OPERATIONS', 'MODERATOR'), ah(async (req, res) => {
  const b = parse(z.object({ hidden: z.boolean(), reason: z.string().max(500).optional() }), req.body);
  const p = await prisma.providerProfile.findUnique({ where: { id: String(req.params.id) } });
  if (!p) throw notFound('Provider');
  const status = b.hidden ? 'HIDDEN' : p.publishedAt ? 'PUBLISHED' : 'DRAFT';
  await prisma.providerProfile.update({ where: { id: p.id }, data: { hiddenByAdmin: b.hidden, status: p.status === 'SUSPENDED' ? p.status : status } });
  await refreshDiscoverability(p.id);
  await audit(req, b.hidden ? 'PROVIDER_HIDE' : 'PROVIDER_UNHIDE', 'ProviderProfile', p.id, { status: p.status }, { hidden: b.hidden, reason: b.reason });
  ok(res, providerRow(await prisma.providerProfile.findUniqueOrThrow({ where: { id: p.id }, include: providerAdminInclude })));
}));

adminRouter.post('/providers/:id/sponsor', requireAdmin('OPERATIONS'), ah(async (req, res) => {
  const b = parse(z.object({ until: z.string().datetime().nullable() }), req.body);
  const p = await prisma.providerProfile.findUnique({ where: { id: String(req.params.id) } });
  if (!p) throw notFound('Provider');
  const until = b.until ? new Date(b.until) : null;
  await prisma.providerProfile.update({ where: { id: p.id }, data: { sponsoredUntil: until } });
  await audit(req, 'PROVIDER_SPONSOR', 'ProviderProfile', p.id, { sponsoredUntil: iso(p.sponsoredUntil) }, { sponsoredUntil: iso(until) });
  ok(res, providerRow(await prisma.providerProfile.findUniqueOrThrow({ where: { id: p.id }, include: providerAdminInclude })));
}));

// ---------- categories ----------
const catRow = (c: { id: string; name: string; slug: string; icon: string | null; parentId: string | null; isActive: boolean; sortOrder: number }) => ({ id: c.id, name: c.name, slug: c.slug, icon: c.icon, parentId: c.parentId, isActive: c.isActive, sortOrder: c.sortOrder });

adminRouter.get('/categories', requireAdmin('OPERATIONS', 'SUPPORT', 'MODERATOR'), ah(async (_req, res) => {
  ok(res, (await prisma.category.findMany({ orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] })).map(catRow));
}));
adminRouter.post('/categories', requireAdmin('OPERATIONS'), ah(async (req, res) => {
  const b = parse(CategorySchema, req.body);
  if (await prisma.category.findUnique({ where: { slug: b.slug } })) throw conflict('Slug already used', 'SLUG_TAKEN');
  const c = await prisma.category.create({ data: b });
  categoriesCache.clear();
  await audit(req, 'CATEGORY_CREATE', 'Category', c.id, undefined, b);
  created(res, catRow(c));
}));
adminRouter.patch('/categories/:id', requireAdmin('OPERATIONS'), ah(async (req, res) => {
  const b = parse(CategorySchema.partial(), req.body);
  const before = await prisma.category.findUnique({ where: { id: String(req.params.id) } });
  if (!before) throw notFound('Category');
  // Only two levels: a sector that has work under it cannot itself go under another one.
  if (b.parentId && (b.parentId === before.id || await prisma.category.count({ where: { parentId: before.id } }))) {
    throw conflict('This sector has work under it, so it cannot be moved under another one', 'CATEGORY_HAS_CHILDREN');
  }
  const c = await prisma.category.update({ where: { id: before.id }, data: b });
  categoriesCache.clear();
  await audit(req, 'CATEGORY_UPDATE', 'Category', c.id, catRow(before), b);
  ok(res, catRow(c));
}));

/** People registered per category (their own listing, plus everything under a main category). */
async function categoryUsage(): Promise<Map<string, number>> {
  const [byCat, cats] = await Promise.all([
    prisma.providerProfile.groupBy({ by: ['primaryCategoryId'], where: { deletedAt: null, primaryCategoryId: { not: null } }, _count: { _all: true } }),
    prisma.category.findMany({ select: { id: true, parentId: true } }),
  ]);
  const own = new Map(byCat.map((r) => [r.primaryCategoryId!, r._count._all]));
  const out = new Map<string, number>();
  for (const c of cats) {
    const n = own.get(c.id) ?? 0;
    out.set(c.id, (out.get(c.id) ?? 0) + n);
    if (c.parentId && n) out.set(c.parentId, (out.get(c.parentId) ?? 0) + n);
  }
  return out;
}

adminRouter.get('/categories/usage', requireAdmin('OPERATIONS', 'SUPPORT', 'MODERATOR'), ah(async (_req, res) => {
  ok(res, Object.fromEntries(await categoryUsage()));
}));

/** Remove a category. Refused while anyone is registered under it (owner 2026-12-18: show the admin why). */
adminRouter.delete('/categories/:id', requireAdmin('OPERATIONS'), ah(async (req, res) => {
  const c = await prisma.category.findUnique({ where: { id: String(req.params.id) }, include: { children: { select: { id: true } } } });
  if (!c) throw notFound('Category');
  const ids = [c.id, ...c.children.map((x) => x.id)];
  const people = await prisma.providerProfile.count({ where: { primaryCategoryId: { in: ids }, deletedAt: null } });
  if (people > 0) {
    throw new AppError(409, 'CATEGORY_IN_USE', `${people} ${people === 1 ? 'person is' : 'people are'} registered under ${c.name}. It cannot be removed. You can hide it instead.`, { people });
  }
  // Nobody registered: delete it (and its sub-categories). If old records still point at it, hide it instead.
  let removed = true;
  try {
    await prisma.$transaction([
      prisma.category.deleteMany({ where: { parentId: c.id } }),
      prisma.category.delete({ where: { id: c.id } }),
    ]);
  } catch {
    removed = false;
    await prisma.category.updateMany({ where: { id: { in: ids } }, data: { isActive: false } });
  }
  categoriesCache.clear();
  await audit(req, removed ? 'CATEGORY_DELETE' : 'CATEGORY_HIDE', 'Category', c.id, catRow(c));
  ok(res, { removed, hidden: !removed });
}));

// ---------- sector requests ----------
adminRouter.get('/sector-requests', requireAdmin('OPERATIONS', 'SUPPORT'), ah(async (req, res) => {
  const q = parse(listQuery, req.query);
  const status = q.status && ['OPEN', 'ADDED', 'DECLINED'].includes(q.status) ? (q.status as 'OPEN') : undefined;
  const parents = new Map((await prisma.category.findMany({ where: { parentId: null }, select: { id: true, name: true } })).map((c) => [c.id, c.name]));
  await paged(req, res, (a) => prisma.sectorRequest.findMany({
    where: { ...(status ? { status } : {}), ...(q.q ? { name: { contains: q.q, mode: 'insensitive' } } : {}) },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], include: { user: { select: { name: true, phone: true, email: true } } }, ...a,
  }), (r) => ({
    id: r.id, name: r.name, note: r.note, parentId: r.parentId, parentName: r.parentId ? parents.get(r.parentId) ?? null : null, city: r.city, status: r.status,
    adminNote: r.adminNote, userName: r.user.name, userContact: r.user.phone ?? r.user.email, createdAt: iso(r.createdAt), resolvedAt: iso(r.resolvedAt),
  }), q.limit, q.cursor);
}));

adminRouter.post('/sector-requests/:id/resolve', requireAdmin('OPERATIONS'), ah(async (req, res) => {
  const b = parse(SectorRequestResolveSchema, req.body);
  const r = await prisma.sectorRequest.findUnique({ where: { id: String(req.params.id) } });
  if (!r) throw notFound('Request');
  if (r.status !== 'OPEN') throw conflict('This request was already handled', 'ALREADY_RESOLVED');
  let categoryId: string | null = null;
  if (b.decision === 'ADD') {
    const raw = (b.name ?? r.name).trim();
    const name = raw === raw.toLowerCase() ? raw.charAt(0).toUpperCase() + raw.slice(1) : raw;
    const parentId = b.parentId ?? r.parentId ?? null;
    const found = await prisma.category.findFirst({ where: { name: { equals: name, mode: 'insensitive' }, parentId } });
    if (found) {
      categoryId = found.id;
      if (!found.isActive) await prisma.category.update({ where: { id: found.id }, data: { isActive: true } });
    } else {
      const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'category';
      let slug = base;
      for (let i = 2; await prisma.category.findUnique({ where: { slug } }); i++) slug = `${base}-${i}`;
      categoryId = (await prisma.category.create({ data: { name, slug, parentId, sortOrder: 999 } })).id;
    }
    categoriesCache.clear();
  }
  // Same name asked by others is handled together.
  const done = await prisma.sectorRequest.updateMany({
    where: { status: 'OPEN', OR: [{ id: r.id }, { name: { equals: r.name, mode: 'insensitive' } }] },
    data: { status: b.decision === 'ADD' ? 'ADDED' : 'DECLINED', adminNote: b.note ?? null, categoryId, resolvedBy: req.admin!.id, resolvedAt: new Date() },
  });
  await audit(req, b.decision === 'ADD' ? 'SECTOR_REQUEST_ADD' : 'SECTOR_REQUEST_DECLINE', 'SectorRequest', r.id, undefined, { ...b, categoryId, count: done.count });
  ok(res, { status: b.decision === 'ADD' ? 'ADDED' : 'DECLINED', categoryId, handled: done.count });
}));

// ---------- people and places ----------
/** Who is on the app and where they are from: cities, states, categories, recent sign-ups. */
adminRouter.get('/people', requireAdmin('OPERATIONS', 'SUPPORT'), ah(async (_req, res) => {
  const since = new Date(Date.now() - 30 * 86_400_000);
  const [userCities, provCities, pins, cats, catNames, newUsers, newProviders, openRequests, scopes] = await Promise.all([
    prisma.user.groupBy({ by: ['city'], where: { status: { not: 'DELETED' }, city: { not: null } }, _count: { _all: true }, orderBy: { _count: { city: 'desc' } }, take: 15 }),
    prisma.providerProfile.groupBy({ by: ['city'], where: { deletedAt: null, city: { not: null } }, _count: { _all: true }, orderBy: { _count: { city: 'desc' } }, take: 15 }),
    prisma.providerProfile.findMany({ where: { deletedAt: null, pinCode: { not: null } }, select: { pinCode: true } }),
    prisma.providerProfile.groupBy({ by: ['primaryCategoryId'], where: { deletedAt: null, primaryCategoryId: { not: null } }, _count: { _all: true }, orderBy: { _count: { primaryCategoryId: 'desc' } }, take: 15 }),
    prisma.category.findMany({ select: { id: true, name: true } }),
    prisma.user.count({ where: { createdAt: { gte: since }, status: { not: 'DELETED' } } }),
    prisma.providerProfile.count({ where: { createdAt: { gte: since }, deletedAt: null } }),
    prisma.sectorRequest.count({ where: { status: 'OPEN' } }),
    prisma.providerProfile.groupBy({ by: ['workScope'], where: { deletedAt: null }, _count: { _all: true } }),
  ]);
  const states = new Map<string, number>();
  for (const p of pins) { const s = stateCodeFromPin(p.pinCode); if (s) states.set(s, (states.get(s) ?? 0) + 1); }
  const names = new Map(catNames.map((c) => [c.id, c.name]));
  ok(res, {
    newUsers30d: newUsers, newProviders30d: newProviders, openSectorRequests: openRequests,
    userCities: userCities.map((r) => ({ name: r.city!, count: r._count._all })),
    providerCities: provCities.map((r) => ({ name: r.city!, count: r._count._all })),
    providerStates: [...states].sort((a, b) => b[1] - a[1]).map(([code, count]) => ({ name: stateName(code), count })),
    topCategories: cats.map((r) => ({ name: names.get(r.primaryCategoryId!) ?? 'Unknown', count: r._count._all })),
    workScopes: Object.fromEntries(scopes.map((r) => [r.workScope, r._count._all])),
  });
}));

// ---------- verifications ----------
const verifRow = (v: Prisma.VerificationGetPayload<{ include: { provider: { select: { displayName: true; slug: true } } } }>): AdminRow => ({
  id: v.id, providerId: v.providerId, providerName: v.provider.displayName, providerSlug: v.provider.slug, type: v.type, status: v.status, label: v.label,
  documentUrl: v.documentUrl, reviewNote: v.reviewNote, reviewedBy: v.reviewedBy, reviewedAt: iso(v.reviewedAt), createdAt: iso(v.createdAt),
});
const verifInclude = { provider: { select: { displayName: true, slug: true } } } as const;

adminRouter.get('/verifications', requireAdmin('OPERATIONS', 'SUPPORT'), ah(async (req, res) => {
  const q = parse(listQuery.extend({ type: z.enum(['MOBILE', 'IDENTITY', 'QUALIFICATION']).optional() }), req.query);
  const where: Prisma.VerificationWhereInput = {
    ...(q.status ? { status: q.status as 'PENDING' } : {}),
    ...(q.type ? { type: q.type } : {}),
    // Someone who deleted their account has nothing left to check.
    provider: { user: { status: { not: 'DELETED' } }, ...(q.q ? { displayName: { contains: q.q, mode: 'insensitive' } } : {}) },
  };
  await paged(req, res, (a) => prisma.verification.findMany({ where, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], include: verifInclude, ...a }), verifRow, q.limit, q.cursor);
}));

adminRouter.post('/verifications/:id/decision', requireAdmin('OPERATIONS', 'SUPPORT'), ah(async (req, res) => {
  const b = parse(AdminDecisionSchema, req.body);
  const v = await prisma.verification.findUnique({ where: { id: String(req.params.id) } });
  if (!v) throw notFound('Verification');
  if (v.status !== 'PENDING') throw conflict('Already decided', 'ALREADY_DECIDED');
  const status = b.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
  await prisma.$transaction(async (tx) => {
    await tx.verification.update({ where: { id: v.id }, data: { status, reviewNote: b.note, reviewedBy: req.admin!.id, reviewedAt: new Date() } });
    if (status === 'APPROVED') {
      if (v.type === 'IDENTITY') await tx.providerProfile.update({ where: { id: v.providerId }, data: { identityVerified: true } });
      if (v.type === 'QUALIFICATION') await tx.providerProfile.update({ where: { id: v.providerId }, data: { qualificationVerified: true } });
    }
    await recompute(v.providerId, tx);
  });
  await audit(req, `VERIFICATION_${status}`, 'Verification', v.id, { status: v.status }, { status, note: b.note });
  const prov = await prisma.providerProfile.findUnique({ where: { id: v.providerId }, select: { userId: true } });
  if (prov) {
    const { notifySafe } = await import('../../integrations/notify');
    await notifySafe(prov.userId, {
      type: `VERIFICATION_${status}`, category: 'ACCOUNT', important: true,
      title: status === 'APPROVED' ? 'Verification approved' : 'Verification rejected',
      body: status === 'APPROVED' ? `Your ${v.type.toLowerCase()} verification was approved.` : `Your ${v.type.toLowerCase()} verification was rejected${b.note ? `: ${b.note}` : '.'}`,
      link: '/provider/verification',
    });
  }
  ok(res, verifRow(await prisma.verification.findUniqueOrThrow({ where: { id: v.id }, include: verifInclude })));
}));

// ---------- plans / subscriptions / payments ----------
const planRow = (p: { id: string; code: string; name: string; interval: 'MONTHLY' | 'YEARLY'; pricePaise: number; features: string[]; isActive: boolean }) => ({
  id: p.id, code: p.code, name: p.name, interval: p.interval, pricePaise: p.pricePaise, features: p.features, isActive: p.isActive,
});
adminRouter.get('/plans', requireAdmin('FINANCE', 'OPERATIONS'), ah(async (_req, res) => ok(res, (await prisma.subscriptionPlan.findMany({ orderBy: { pricePaise: 'asc' } })).map(planRow))));
adminRouter.post('/plans', requireAdmin('FINANCE'), ah(async (req, res) => {
  const b = parse(PlanSchema, req.body);
  if (await prisma.subscriptionPlan.findUnique({ where: { code: b.code } })) throw conflict('Plan code already exists', 'CODE_TAKEN');
  const p = await prisma.subscriptionPlan.create({ data: b });
  await audit(req, 'PLAN_CREATE', 'SubscriptionPlan', p.id, undefined, b);
  created(res, planRow(p));
}));
adminRouter.patch('/plans/:id', requireAdmin('FINANCE'), ah(async (req, res) => {
  const b = parse(PlanSchema.partial(), req.body);
  const before = await prisma.subscriptionPlan.findUnique({ where: { id: String(req.params.id) } });
  if (!before) throw notFound('Plan');
  // A price/interval change must not mutate the Razorpay plan: drop the mapping so a new one is created on next checkout.
  const repriced = (b.pricePaise !== undefined && b.pricePaise !== before.pricePaise) || (b.interval && b.interval !== before.interval);
  const p = await prisma.subscriptionPlan.update({ where: { id: before.id }, data: { ...b, ...(repriced ? { razorpayPlanId: null } : {}) } });
  await audit(req, 'PLAN_UPDATE', 'SubscriptionPlan', p.id, planRow(before), b);
  ok(res, planRow(p));
}));

adminRouter.get('/subscriptions', requireAdmin('FINANCE', 'OPERATIONS', 'SUPPORT'), ah(async (req, res) => {
  const q = parse(listQuery, req.query);
  const where: Prisma.SubscriptionWhereInput = {
    ...(q.status ? { status: q.status as 'ACTIVE' } : {}),
    ...(q.q ? { provider: { displayName: { contains: q.q, mode: 'insensitive' } } } : {}),
  };
  await paged(req, res, (a) => prisma.subscription.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], include: { plan: true, provider: { select: { displayName: true } } }, ...a }),
    (s) => ({ id: s.id, providerId: s.providerId, providerName: s.provider.displayName, plan: s.plan.code, planName: s.plan.name, pricePaise: s.plan.pricePaise, status: s.status, razorpaySubscriptionId: s.razorpaySubscriptionId, currentPeriodEnd: iso(s.currentPeriodEnd), pastDueSince: iso(s.pastDueSince), cancelAtPeriodEnd: s.cancelAtPeriodEnd, createdAt: iso(s.createdAt) }),
    q.limit, q.cursor);
}));
adminRouter.post('/subscriptions/:id/reconcile', requireAdmin('FINANCE', 'OPERATIONS'), ah(async (req, res) => {
  const s = await prisma.subscription.findUnique({ where: { id: String(req.params.id) } });
  if (!s) throw notFound('Subscription');
  await reconcileOne(s.id);
  await audit(req, 'SUBSCRIPTION_RECONCILE', 'Subscription', s.id);
  const f = await prisma.subscription.findUniqueOrThrow({ where: { id: s.id }, include: { plan: true } });
  ok(res, { id: f.id, providerId: f.providerId, plan: f.plan.code, status: f.status, currentPeriodEnd: iso(f.currentPeriodEnd) });
}));
adminRouter.get('/payments', requireAdmin('FINANCE'), ah(async (req, res) => {
  const q = parse(listQuery, req.query);
  const where: Prisma.PaymentWhereInput = {
    ...(q.status ? { status: q.status as 'CAPTURED' } : {}),
    ...(q.q ? { OR: [{ razorpayPaymentId: { contains: q.q } }, { subscription: { provider: { displayName: { contains: q.q, mode: 'insensitive' } } } }] } : {}),
  };
  await paged(req, res, (a) => prisma.payment.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], include: { subscription: { select: { providerId: true, provider: { select: { displayName: true } } } } }, ...a }),
    (p) => ({ id: p.id, razorpayPaymentId: p.razorpayPaymentId, providerId: p.subscription.providerId, providerName: p.subscription.provider.displayName, amountPaise: p.amountPaise, status: p.status, method: p.method, failureReason: p.failureReason, paidAt: iso(p.paidAt), createdAt: iso(p.createdAt) }),
    q.limit, q.cursor);
}));

// ---------- reviews ----------
const reviewRow = (r: Prisma.ReviewGetPayload<{ include: { author: { select: { name: true } }; provider: { select: { displayName: true } } } }>): AdminRow => ({
  id: r.id, providerId: r.providerId, providerName: r.provider.displayName, authorName: r.author.name, overall: r.overall, comment: r.comment, reply: r.reply, status: r.status, createdAt: iso(r.createdAt),
});
const reviewAdminInclude = { author: { select: { name: true } }, provider: { select: { displayName: true } } } as const;

adminRouter.get('/reviews', requireAdmin('MODERATOR', 'SUPPORT'), ah(async (req, res) => {
  const q = parse(listQuery, req.query);
  const where: Prisma.ReviewWhereInput = {
    ...(q.status ? { status: q.status as 'VISIBLE' } : {}),
    ...(q.q ? { OR: [{ comment: { contains: q.q, mode: 'insensitive' } }, { provider: { displayName: { contains: q.q, mode: 'insensitive' } } }, { author: { name: { contains: q.q, mode: 'insensitive' } } }] } : {}),
  };
  await paged(req, res, (a) => prisma.review.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], include: reviewAdminInclude, ...a }), reviewRow, q.limit, q.cursor);
}));
adminRouter.post('/reviews/:id/moderate', requireAdmin('MODERATOR'), ah(async (req, res) => {
  const b = parse(z.object({ status: z.enum(['VISIBLE', 'HIDDEN', 'REMOVED']), note: z.string().max(500).optional() }), req.body);
  const before = await prisma.review.findUnique({ where: { id: String(req.params.id) } });
  if (!before) throw notFound('Review');
  await prisma.$transaction(async (tx) => {
    await tx.review.update({ where: { id: before.id }, data: { status: b.status } });
    await recalcRating(tx, before.providerId);
  });
  await audit(req, 'REVIEW_MODERATE', 'Review', before.id, { status: before.status }, { status: b.status, note: b.note });
  ok(res, reviewRow(await prisma.review.findUniqueOrThrow({ where: { id: before.id }, include: reviewAdminInclude })));
}));

// ---------- reports ----------
const reportRow = (r: Prisma.ReportGetPayload<{ include: { reporter: { select: { name: true; email: true } } } }>): AdminRow => ({
  id: r.id, targetType: r.targetType, targetId: r.targetId, reason: r.reason, details: r.details, status: r.status, resolution: r.resolution,
  reporterId: r.reporterId, reporterName: r.reporter.name, handledBy: r.handledBy, createdAt: iso(r.createdAt),
});
const reportInclude = { reporter: { select: { name: true, email: true } } } as const;

adminRouter.get('/reports', requireAdmin('MODERATOR', 'SUPPORT'), ah(async (req, res) => {
  const q = parse(listQuery.extend({ type: z.string().max(40).optional() }), req.query);
  const where: Prisma.ReportWhereInput = {
    ...(q.status ? { status: q.status as 'OPEN' } : {}),
    ...(q.type ? { targetType: q.type } : {}),
    ...(q.q ? { OR: [{ reason: { contains: q.q, mode: 'insensitive' } }, { details: { contains: q.q, mode: 'insensitive' } }, { reporter: { name: { contains: q.q, mode: 'insensitive' } } }] } : {}),
  };
  await paged(req, res, (a) => prisma.report.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], include: reportInclude, ...a }), reportRow, q.limit, q.cursor);
}));
adminRouter.post('/reports/:id/resolve', requireAdmin('MODERATOR', 'SUPPORT'), ah(async (req, res) => {
  const b = parse(z.object({ status: z.enum(['RESOLVED', 'DISMISSED']), resolution: z.string().max(1000).optional() }), req.body);
  const before = await prisma.report.findUnique({ where: { id: String(req.params.id) } });
  if (!before) throw notFound('Report');
  await prisma.report.update({ where: { id: before.id }, data: { status: b.status, resolution: b.resolution, handledBy: req.admin!.id } });
  await audit(req, 'REPORT_RESOLVE', 'Report', before.id, { status: before.status }, b);
  ok(res, reportRow(await prisma.report.findUniqueOrThrow({ where: { id: before.id }, include: reportInclude })));
}));

// ---------- audit logs / admins (SUPER_ADMIN only) ----------
adminRouter.get('/audit-logs', requireAdmin(), ah(async (req, res) => {
  if (req.admin!.role !== 'SUPER_ADMIN') throw new AppError(403, 'FORBIDDEN', 'Super admin only');
  const q = parse(listQuery.extend({ targetType: z.string().max(60).optional(), adminId: z.string().optional(), from: z.string().date().optional(), to: z.string().date().optional() }), req.query);
  const where: Prisma.AuditLogWhereInput = { ...(q.targetType ? { targetType: q.targetType } : {}), ...(q.adminId ? { adminId: q.adminId } : {}), ...(q.q ? { OR: [{ action: { contains: q.q.replace(/\s+/g, '_'), mode: 'insensitive' } }, { admin: { email: { contains: q.q, mode: 'insensitive' } } }] } : {}),
    // Dates are whole days in India time.
    ...(q.from || q.to ? { createdAt: { ...(q.from ? { gte: new Date(`${q.from}T00:00:00+05:30`) } : {}), ...(q.to ? { lte: new Date(`${q.to}T23:59:59.999+05:30`) } : {}) } } : {}),
  };
  await paged(req, res, (a) => prisma.auditLog.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], include: { admin: { select: { email: true } } }, ...a }),
    (l) => ({ id: l.id, adminId: l.adminId, adminEmail: l.admin.email, action: l.action, targetType: l.targetType, targetId: l.targetId, before: l.before, after: l.after, ip: l.ip, createdAt: iso(l.createdAt) }),
    q.limit, q.cursor);
}));

adminRouter.get('/admins', requireAdmin(), ah(async (req, res) => {
  if (req.admin!.role !== 'SUPER_ADMIN') throw new AppError(403, 'FORBIDDEN', 'Super admin only');
  ok(res, (await prisma.adminUser.findMany({ orderBy: { createdAt: 'asc' } })).map(adminMe));
}));
adminRouter.post('/admins', requireAdmin(), ah(async (req, res) => {
  if (req.admin!.role !== 'SUPER_ADMIN') throw new AppError(403, 'FORBIDDEN', 'Super admin only');
  const b = parse(z.object({ email: z.string().email(), name: z.string().min(2).max(80), password: z.string().min(10).max(100), role: AdminRole }), req.body);
  if (await prisma.adminUser.findUnique({ where: { email: b.email.toLowerCase() } })) throw conflict('Admin already exists', 'EMAIL_TAKEN');
  const a = await prisma.adminUser.create({ data: { email: b.email.toLowerCase(), name: b.name, role: b.role, passwordHash: await hashPassword(b.password) } });
  await audit(req, 'ADMIN_CREATE', 'AdminUser', a.id, undefined, { email: a.email, role: a.role });
  created(res, adminMe(a));
}));

// ---------- support desk ----------
adminTicketRoutes(adminRouter, audit);
