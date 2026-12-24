import bcrypt from 'bcryptjs';
import { beforeAll, describe, expect, it } from 'vitest';
import { prisma, sha256 } from '../src/lib/core';
import { V1, api, dbReady, loginPhone, rand } from './helpers';

let ready = false;
beforeAll(async () => {
  ready = await dbReady();
  if (!ready) console.warn('SKIPPED admin tests: database not reachable');
});
const t = (name: string, fn: () => Promise<void>) => it(name, async (ctx) => (ready ? fn() : ctx.skip()));

const PASSWORD = 'Initial-pass-1';
async function makeAdmin(role: 'SUPER_ADMIN' | 'SUPPORT' | 'FINANCE' = 'SUPER_ADMIN') {
  const email = `admin${rand(8)}@example.test`;
  const a = await prisma.adminUser.create({ data: { email, name: 'Test Admin', role, passwordHash: await bcrypt.hash(PASSWORD, 4) } });
  return { ...a, email };
}
const login = async (email: string, password = PASSWORD) => api().post(`${V1}/admin/auth/login`).send({ email, password });
const resetToken = async (adminId: string) => {
  const token = `tok_${rand(30)}`;
  await prisma.adminPasswordReset.create({ data: { adminId, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 30 * 60_000) } });
  return token;
};

describe('admin auth', () => {
  t('logs in and enforces RBAC', async () => {
    const support = await makeAdmin('SUPPORT');
    const { body } = await login(support.email).then((r) => (expect(r.status).toBe(200), r));
    const auth = { Authorization: `Bearer ${body.data.accessToken}` };
    await api().get(`${V1}/admin/support/tickets`).set(auth).expect(200);
    await api().get(`${V1}/admin/payments`).set(auth).expect(403); // FINANCE only
    await api().get(`${V1}/admin/audit-logs`).set(auth).expect(403); // super admin only
    await login(support.email, 'wrong-password').then((r) => expect(r.status).toBe(401));
    // a user token is not an admin token
    const u = await loginPhone();
    await api().get(`${V1}/admin/overview`).set(u.auth).expect(401);
  });

  t('forgot always answers ok (no enumeration) and emails a reset link for real admins', async () => {
    const a = await makeAdmin();
    const ok1 = await api().post(`${V1}/admin/auth/forgot`).send({ email: a.email }).expect(200);
    const ok2 = await api().post(`${V1}/admin/auth/forgot`).send({ email: `nobody${rand(6)}@example.test` }).expect(200);
    expect(ok1.body.data).toEqual(ok2.body.data);
    expect(await prisma.adminPasswordReset.count({ where: { adminId: a.id } })).toBe(1);
    const mail = await prisma.emailLog.findFirst({ where: { to: a.email, template: 'admin-password-reset' } });
    expect(mail).toBeTruthy();
    expect(JSON.stringify(mail!.vars)).toContain('http://localhost:5174/reset-password?token=');
  });

  t('reset token is single use; old sessions and the old password stop working', async () => {
    const a = await makeAdmin();
    const oldToken = (await login(a.email)).body.data.accessToken as string;
    await api().get(`${V1}/admin/auth/me`).set({ Authorization: `Bearer ${oldToken}` }).expect(200);

    const token = await resetToken(a.id);
    await api().post(`${V1}/admin/auth/reset`).send({ token, password: 'Brand-new-pass-2' }).expect(200);
    const again = await api().post(`${V1}/admin/auth/reset`).send({ token, password: 'Another-pass-3x' }).expect(400);
    expect(again.body.error.code).toBe('RESET_TOKEN_INVALID');

    await api().get(`${V1}/admin/auth/me`).set({ Authorization: `Bearer ${oldToken}` }).expect(401);
    expect((await login(a.email)).status).toBe(401);
    const fresh = await login(a.email, 'Brand-new-pass-2');
    expect(fresh.status).toBe(200);
    expect(await prisma.auditLog.count({ where: { adminId: a.id, action: 'ADMIN_PASSWORD_RESET' } })).toBe(1);
  });

  t('expired tokens are rejected and change-password needs the current password', async () => {
    const a = await makeAdmin();
    const token = await resetToken(a.id);
    await prisma.adminPasswordReset.updateMany({ where: { tokenHash: sha256(token) }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await api().post(`${V1}/admin/auth/reset`).send({ token, password: 'Brand-new-pass-2' }).expect(400);

    const access = (await login(a.email)).body.data.accessToken as string;
    const auth = { Authorization: `Bearer ${access}` };
    await api().post(`${V1}/admin/auth/change-password`).set(auth).send({ currentPassword: 'nope-nope-1', newPassword: 'Changed-pass-77' }).expect(400);
    await api().post(`${V1}/admin/auth/change-password`).set(auth).send({ currentPassword: PASSWORD, newPassword: 'Changed-pass-77' }).expect(200);
    await api().get(`${V1}/admin/auth/me`).set(auth).expect(401); // token predates the change
    expect((await login(a.email, 'Changed-pass-77')).status).toBe(200);
  });
});

describe('admin support desk', () => {
  t('staff reply notifies the user, flips status, and user reply reopens', async () => {
    const admin = await makeAdmin('SUPPORT');
    const auth = { Authorization: `Bearer ${(await login(admin.email)).body.data.accessToken}` };
    const user = await loginPhone();
    const tk = await api().post(`${V1}/support/tickets`).set(user.auth).send({ category: 'ACCOUNT', subject: 'Cannot update profile', message: 'The save button does nothing.' }).expect(201);
    const id = tk.body.data.id;

    const list = await api().get(`${V1}/admin/support/tickets`).set(auth).query({ status: 'OPEN' }).expect(200);
    expect(list.body.data.some((x: { id: string }) => x.id === id)).toBe(true);

    await api().post(`${V1}/admin/support/tickets/${id}/messages`).set(auth).send({ body: 'We are looking into it.' }).expect(201);
    const detail = await api().get(`${V1}/support/tickets/${id}`).set(user.auth).expect(200);
    expect(detail.body.data.status).toBe('WAITING_ON_USER');
    expect(detail.body.data.messages.at(-1)).toMatchObject({ fromStaff: true, authorName: 'help Support' });
    const notes = await api().get(`${V1}/notifications`).set(user.auth).expect(200);
    expect(notes.body.data.some((n: { category: string; link: string }) => n.category === 'ACCOUNT' && n.link === `/support/${id}`)).toBe(true);

    await api().post(`${V1}/support/tickets/${id}/messages`).set(user.auth).send({ body: 'Thanks, still failing.' }).expect(201);
    expect((await api().get(`${V1}/support/tickets/${id}`).set(user.auth)).body.data.status).toBe('OPEN');
    expect(await prisma.auditLog.count({ where: { adminId: admin.id, targetId: id } })).toBe(1);
  });
});

describe('admin lists', () => {
  type Row = Record<string, unknown> & { id: string };
  /** A published professional with one sponsored, subscribed, reviewed profile, under a unique name. */
  async function seedProvider(name: string, extra: { sponsoredUntil?: Date } = {}) {
    const u = await loginPhone();
    const p = await prisma.providerProfile.create({ data: { userId: u.userId, slug: `t-${rand(10).toLowerCase()}`, displayName: name, ...extra } });
    return { p, userId: u.userId };
  }

  t('filters and searches really narrow the lists, and rows carry what the screens show', async () => {
    const admin = await makeAdmin();
    const auth = { Authorization: `Bearer ${(await login(admin.email)).body.data.accessToken}` };
    const list = async (path: string, q: Record<string, string>) => (await api().get(`${V1}/admin/${path}`).set(auth).query({ limit: 100, ...q }).expect(200)).body.data as Row[];
    const tag = rand(8);
    const a = await seedProvider(`Asha ${tag}`, { sponsoredUntil: new Date(Date.now() + 86_400_000) });
    const b = await seedProvider(`Bala ${tag}`, { sponsoredUntil: new Date(Date.now() - 86_400_000) });

    // Only current sponsorships count as sponsored.
    expect((await list('providers', { q: tag })).map((r) => r.id).sort()).toEqual([a.p.id, b.p.id].sort());
    expect((await list('providers', { q: tag, sponsored: 'true' })).map((r) => r.id)).toEqual([a.p.id]);
    expect(await list('providers', { q: tag, discoverable: 'true' })).toEqual([]);

    const plan = await prisma.subscriptionPlan.create({ data: { code: `T_${rand(8).toUpperCase()}`, name: 'Test plan', interval: 'MONTHLY', pricePaise: 900 } });
    await prisma.subscription.create({ data: { providerId: a.p.id, planId: plan.id, status: 'ACTIVE', razorpaySubscriptionId: `sub_t_${rand(10)}` } });
    expect((await list('providers', { q: tag, subscription: 'ACTIVE' })).map((r) => [r.id, r.subscriptionStatus])).toEqual([[a.p.id, 'ACTIVE']]);
    expect((await list('providers', { q: tag, subscription: 'NONE' })).map((r) => r.id)).toEqual([b.p.id]);
    expect(await list('subscriptions', { q: `Asha ${tag}` })).toMatchObject([{ planName: 'Test plan', pricePaise: 900 }]);
    expect(await list('subscriptions', { q: `Bala ${tag}` })).toEqual([]);

    await prisma.verification.createMany({ data: [{ providerId: a.p.id, type: 'IDENTITY' }, { providerId: a.p.id, type: 'QUALIFICATION', status: 'APPROVED' }] });
    expect((await list('verifications', { q: tag })).length).toBe(2);
    expect((await list('verifications', { q: tag, type: 'IDENTITY' })).map((r) => r.type)).toEqual(['IDENTITY']);
    // A deleted account leaves nothing to check in the queue.
    await prisma.user.update({ where: { id: a.userId }, data: { status: 'DELETED' } });
    expect(await list('verifications', { q: tag })).toEqual([]);
    await prisma.user.update({ where: { id: a.userId }, data: { status: 'ACTIVE' } });

    await prisma.report.create({ data: { reporterId: b.userId, targetType: 'PROVIDER', targetId: a.p.id, reason: 'SPAM', details: `note ${tag}` } });
    expect((await list('reports', { q: tag, type: 'PROVIDER' })).length).toBe(1);
    expect(await list('reports', { q: tag, type: 'REVIEW' })).toEqual([]);

    // One exact person, used by links from the support desk.
    expect((await list('users', { q: a.userId })).map((r) => r.id)).toEqual([a.userId]);
    await api().get(`${V1}/admin/providers`).set(auth).query({ sponsored: 'maybe' }).expect(422);
  });

  t('activity log filters by area, words and day', async () => {
    const admin = await makeAdmin();
    const auth = { Authorization: `Bearer ${(await login(admin.email)).body.data.accessToken}` };
    const { p } = await seedProvider(`Log ${rand(8)}`);
    await api().post(`${V1}/admin/providers/${p.id}/visibility`).set(auth).send({ hidden: true, reason: 'test reason' }).expect(200);
    const list = async (q: Record<string, string>) => (await api().get(`${V1}/admin/audit-logs`).set(auth).query({ adminId: admin.id, ...q }).expect(200)).body.data as Row[];
    expect(await list({ q: 'provider hide', targetType: 'ProviderProfile' })).toMatchObject([{ adminEmail: admin.email, after: { reason: 'test reason' } }]);
    expect(await list({ targetType: 'Review' })).toEqual([]);
    expect(await list({ to: '2020-01-01' })).toEqual([]);
    expect((await list({ from: '2020-01-01' })).map((r) => (r as unknown as { action: string }).action).sort()).toEqual(['ADMIN_SIGN_IN', 'PROVIDER_HIDE']);
  });

  t('a sub-category can move back to being a main sector, but sectors with work under them stay put', async () => {
    const admin = await makeAdmin();
    const auth = { Authorization: `Bearer ${(await login(admin.email)).body.data.accessToken}` };
    const mk = async (parentId?: string) => (await api().post(`${V1}/admin/categories`).set(auth).send({ name: `Cat ${rand(6)}`, slug: `t-${rand(10)}`, parentId }).expect(201)).body.data as Row;
    const main = await mk(); const other = await mk(); const sub = await mk(main.id);
    await api().patch(`${V1}/admin/categories/${main.id}`).set(auth).send({ parentId: other.id }).expect(409);
    const moved = await api().patch(`${V1}/admin/categories/${sub.id}`).set(auth).send({ parentId: null }).expect(200);
    expect(moved.body.data.parentId).toBeNull();
    await prisma.category.deleteMany({ where: { id: { in: [main.id, other.id, sub.id] } } });
  });
});
