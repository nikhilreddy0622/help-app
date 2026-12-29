import bcrypt from 'bcryptjs';
import type { Router } from 'express';
import request from 'supertest';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { SubmitVerificationSchema, UpdateMeSchema } from '@help/validation';
import { Prisma } from '@prisma/client';
import { createApp } from '../src/app';
import { purgeCodes, sealOldFields } from '../src/jobs';
import { LOG_REDACT, logger, prisma } from '../src/lib/core';
import { open, seal } from '../src/lib/seal';
import { contentMatches, sniffType, UPLOAD_FORMATS } from '../src/modules/media/files';
import { getLastOtpForTest } from '../src/modules/auth/otp';
import { withoutContact } from '../src/modules/subscriptions/webhook';
import { V1, anyCategory, api, app, dbReady, loginEmail, loginPhone, makeProvider, rand, uniqueEmail } from './helpers';

let ready = false;
beforeAll(async () => {
  ready = await dbReady();
  if (!ready) console.warn('SKIPPED security tests: database not reachable');
});
afterEach(() => { vi.restoreAllMocks(); delete process.env.RATE_LIMIT_IN_TEST; });
const t = (name: string, fn: () => Promise<void>) => it(name, async (ctx) => (ready ? fn() : ctx.skip()));

const PASSWORD = 'Initial-pass-1';
type Role = 'SUPER_ADMIN' | 'OPERATIONS' | 'SUPPORT' | 'FINANCE' | 'MODERATOR';
async function makeAdmin(role: Role = 'SUPER_ADMIN') {
  return prisma.adminUser.create({ data: { email: `sec${rand(9)}@example.test`, name: 'Sec Admin', role, passwordHash: await bcrypt.hash(PASSWORD, 4) } });
}
const signIn = (email: string, password = PASSWORD) => api().post(`${V1}/admin/auth/login`).send({ email, password });
const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
const adminAuth = async (role: Role = 'SUPER_ADMIN') => {
  const a = await makeAdmin(role);
  return { a, auth: bearer((await signIn(a.email).expect(200)).body.data.accessToken) };
};
const emailedCode = async (to: string) =>
  ((await prisma.emailLog.findFirstOrThrow({ where: { to, template: 'otp-code' }, orderBy: { createdAt: 'desc' } })).vars as { code: string }).code;
const actions = async (adminId: string) => (await prisma.auditLog.findMany({ where: { adminId } })).map((r) => r.action);

describe('1. admin passwords and lockout', () => {
  t('locks after repeated wrong passwords, with the same answer, and logs it', async () => {
    const a = await makeAdmin();
    const warn = vi.spyOn(logger, 'warn');
    let last;
    for (let i = 0; i < 8; i++) last = await signIn(a.email, 'wrong').expect(401);
    const right = await signIn(a.email).expect(401);
    expect(right.body).toEqual(last!.body);
    expect((await signIn(`nobody${rand(8)}@example.test`).expect(401)).body).toEqual(last!.body);
    expect(await actions(a.id)).toContain('ADMIN_LOCKED');
    expect(warn.mock.calls.some((c) => /locked/.test(String(c[1])))).toBe(true);
    await prisma.adminUser.update({ where: { id: a.id }, data: { lockedUntil: new Date(Date.now() - 1000) } });
    await signIn(a.email).expect(200);
  });

  t('older, weaker password hashes are upgraded at sign-in', async () => {
    const a = await makeAdmin();
    await signIn(a.email).expect(200);
    expect(bcrypt.getRounds((await prisma.adminUser.findUniqueOrThrow({ where: { id: a.id } })).passwordHash)).toBe(12);
    await signIn(a.email).expect(200);
  });

  t('a password reset also ends a lockout', async () => {
    const a = await makeAdmin();
    await prisma.adminUser.update({ where: { id: a.id }, data: { lockedUntil: new Date(Date.now() + 600_000) } });
    await api().post(`${V1}/admin/auth/forgot`).send({ email: a.email }).expect(200);
    const mail = await prisma.emailLog.findFirstOrThrow({ where: { to: a.email, template: 'admin-password-reset' } });
    const token = /token=([^"&]+)/.exec(JSON.stringify(mail.vars))![1]!;
    await api().post(`${V1}/admin/auth/reset`).send({ token, password: 'Brand-new-pass-2' }).expect(200);
    await signIn(a.email, 'Brand-new-pass-2').expect(200);
  });
});

describe('2. sessions', () => {
  t('the same refresh token used twice at once gives one new session at most, then ends the family', async () => {
    const s = await loginPhone();
    const rs = await Promise.all([1, 2, 3, 4].map(() => api().post(`${V1}/auth/refresh`).send({ refreshToken: s.refresh })));
    expect(rs.filter((r) => r.status === 200).length).toBeLessThanOrEqual(1);
    expect(rs.filter((r) => r.status === 401).length).toBeGreaterThanOrEqual(3);
    expect(await prisma.session.count({ where: { userId: s.userId, revokedAt: null } })).toBe(0);
  });

  t('admin sign-out and password change end the session on the server', async () => {
    const { a, auth } = await adminAuth();
    const other = bearer((await signIn(a.email).expect(200)).body.data.accessToken);
    await api().post(`${V1}/admin/auth/logout`).set(auth).expect(200);
    await api().get(`${V1}/admin/auth/me`).set(auth).expect(401);
    await api().get(`${V1}/admin/auth/me`).set(other).expect(200);
    await api().post(`${V1}/admin/auth/change-password`).set(other).send({ currentPassword: PASSWORD, newPassword: 'Brand-new-pass-2' }).expect(200);
    await api().get(`${V1}/admin/auth/me`).set(other).expect(401);
    expect(await actions(a.id)).toEqual(expect.arrayContaining(['ADMIN_SIGN_IN', 'ADMIN_SIGN_OUT', 'ADMIN_PASSWORD_CHANGE']));
  });

  t('typing someone else\'s email does not capture their account', async () => {
    const attacker = await loginPhone();
    const email = uniqueEmail();
    await api().patch(`${V1}/users/me`).set(attacker.auth).send({ email }).expect(200);
    const owner = await loginEmail(email);
    expect(owner.userId).not.toBe(attacker.userId);
    expect(await prisma.user.findUniqueOrThrow({ where: { id: attacker.userId } })).toMatchObject({ email: null, status: 'ACTIVE' });
    // A proven email still finds the same account.
    await prisma.otpChallenge.updateMany({ where: { phone: email }, data: { createdAt: new Date(Date.now() - 120_000) } }); // past the resend wait
    expect((await loginEmail(email)).userId).toBe(owner.userId);
  });

  t('parallel guesses of a sign-in code cannot get more than the allowed tries', async () => {
    const email = uniqueEmail();
    await api().post(`${V1}/auth/email/request`).send({ email }).expect(200);
    const code = getLastOtpForTest(email)!;
    const wrong = code === '000000' ? '000001' : '000000';
    await Promise.all(Array.from({ length: 15 }, () => api().post(`${V1}/auth/email/verify`).send({ email, code: wrong, platform: 'web' })));
    const ch = await prisma.otpChallenge.findFirstOrThrow({ where: { phone: email } });
    expect(ch.attempts).toBeLessThanOrEqual(5);
    await api().post(`${V1}/auth/email/verify`).send({ email, code, platform: 'web' }).expect(429);
  });
});

describe('4. admin second step', () => {
  t('is opt-in, needs password and a code, and then guards sign-in', async () => {
    const { a, auth } = await adminAuth('FINANCE');
    await api().post(`${V1}/admin/auth/two-factor/start`).set(auth).send({ password: 'wrong' }).expect(400);
    const start = await api().post(`${V1}/admin/auth/two-factor/start`).set(auth).send({ password: PASSWORD }).expect(200);
    const row = await prisma.adminCode.findUniqueOrThrow({ where: { id: start.body.data.challengeId } });
    const code = await emailedCode(a.email);
    expect(row.codeHash).not.toContain(code);
    expect(row.expiresAt.getTime() - Date.now()).toBeLessThanOrEqual(5 * 60_000);
    const on = await api().post(`${V1}/admin/auth/two-factor/confirm`).set(auth).send({ challengeId: row.id, code }).expect(200);
    expect(on.body.data.twoFactorEnabled).toBe(true);

    const first = await signIn(a.email).expect(200);
    expect(first.body.data).toEqual({ twoFactorRequired: true, challengeId: expect.any(String) });
    const second = { challengeId: first.body.data.challengeId as string, code: await emailedCode(a.email) };
    // A sign-in code cannot be used for anything else.
    await api().post(`${V1}/admin/auth/two-factor/confirm`).set(auth).send(second).expect(400);
    const done = await api().post(`${V1}/admin/auth/login/verify`).send(second).expect(200);
    await api().get(`${V1}/admin/auth/me`).set(bearer(done.body.data.accessToken)).expect(200);
    await api().post(`${V1}/admin/auth/login/verify`).send(second).expect(400); // single use

    await api().post(`${V1}/admin/auth/two-factor/off`).set(auth).send({ password: PASSWORD }).expect(200);
    expect((await signIn(a.email).expect(200)).body.data.accessToken).toEqual(expect.any(String));
    expect(await actions(a.id)).toEqual(expect.arrayContaining(['ADMIN_2FA_ON', 'ADMIN_2FA_OFF']));
  });

  t('allows five tries, even in parallel, and expires', async () => {
    const a = await makeAdmin();
    await prisma.adminUser.update({ where: { id: a.id }, data: { twoFactorEnabled: true } });
    const id = (await signIn(a.email).expect(200)).body.data.challengeId as string;
    const code = await emailedCode(a.email);
    const wrong = code === '000000' ? '000001' : '000000';
    await Promise.all(Array.from({ length: 12 }, () => api().post(`${V1}/admin/auth/login/verify`).send({ challengeId: id, code: wrong })));
    expect((await prisma.adminCode.findUniqueOrThrow({ where: { id } })).attempts).toBe(5);
    await api().post(`${V1}/admin/auth/login/verify`).send({ challengeId: id, code }).expect(400);

    const id2 = (await signIn(a.email).expect(200)).body.data.challengeId as string;
    await prisma.adminCode.update({ where: { id: id2 }, data: { expiresAt: new Date(Date.now() - 1) } });
    await api().post(`${V1}/admin/auth/login/verify`).send({ challengeId: id2, code: await emailedCode(a.email) }).expect(400);
  });
});

// ---------- 5. every route ----------
/** Routes anyone may call. Adding one here is a security decision: say why in the review. */
const PUBLIC = new Set([
  'GET /health', 'GET /health/db',
  'POST /api/v1/payments/webhooks/razorpay', // checks Razorpay's signature
  'POST /api/v1/auth/otp/request', 'POST /api/v1/auth/otp/verify', 'POST /api/v1/auth/email/request', 'POST /api/v1/auth/email/verify',
  'POST /api/v1/auth/google', 'POST /api/v1/auth/apple', 'POST /api/v1/auth/refresh',
  'GET /api/v1/categories', 'GET /api/v1/discovery/search', 'GET /api/v1/discovery/faces', 'GET /api/v1/discovery/home',
  'GET /api/v1/discovery/geocode', 'GET /api/v1/discovery/reverse-geocode',
  'GET /api/v1/providers/id/:helpId', 'GET /api/v1/providers/:slug', 'GET /api/v1/providers/:providerId/reviews', 'GET /api/v1/reviews/eligibility/:providerId',
  'GET /api/v1/jobs', 'GET /api/v1/jobs/:id', 'GET /api/v1/subscriptions/plans', 'GET /api/v1/subscriptions/mode',
  'POST /api/v1/media/local-upload', // development only, needs a signed payload
  'GET /api/v1/providers/id-check/return', // only a "go back to the app" page, no data
  'GET /api/v1/providers/id-check/mock', 'GET /api/v1/providers/id-check/mock/decide', // fake DigiLocker, 404 unless DIGILOCKER=mock outside production
  'POST /api/v1/admin/auth/login', 'POST /api/v1/admin/auth/login/verify', 'POST /api/v1/admin/auth/forgot', 'POST /api/v1/admin/auth/reset',
]);
interface Layer { route?: { path: string; methods: Record<string, boolean> }; name: string; regexp: RegExp; handle: { stack?: Layer[] } }
function walk(stack: Layer[], base = ''): string[] {
  return stack.flatMap((l) => {
    if (l.route) return Object.keys(l.route.methods).map((m) => `${m.toUpperCase()} ${(base + l.route!.path).replace(/(.)\/$/, '$1')}`);
    if (!l.handle.stack) return [];
    const mount = l.regexp.source.replace('^', '').replace('\\/?(?=\\/|$)', '').replace(/\\\//g, '/');
    if (/[()?:]/.test(mount)) throw new Error(`Cannot read mount path ${l.regexp.source}`);
    return walk(l.handle.stack, base + mount);
  });
}

describe('5. authorization on every route', () => {
  const all = [...new Set(walk((app as unknown as { _router: Router & { stack: Layer[] } })._router.stack))];
  const call = (r: string, auth: Record<string, string> = {}) => {
    const [m, p] = r.split(' ') as [string, string];
    return request(app)[m.toLowerCase() as 'get'](p.replace(/:\w+/g, 'x')).set(auth);
  };

  t('refuses strangers everywhere except the public list', async () => {
    expect(all.length).toBeGreaterThan(120);
    expect([...PUBLIC].filter((p) => !all.includes(p))).toEqual([]); // no stale entries
    const open_: string[] = [];
    for (const r of all) if (!PUBLIC.has(r) && (await call(r)).status !== 401) open_.push(r);
    expect(open_).toEqual([]);
  });

  t('app users cannot reach any admin route', async () => {
    const u = await loginPhone();
    const open_: string[] = [];
    for (const r of all.filter((x) => x.includes('/admin/') && !PUBLIC.has(x))) if ((await call(r, u.auth)).status !== 401) open_.push(r);
    expect(open_).toEqual([]);
  });

  t('admin roles stop where they should', async () => {
    const denied: [Role, string][] = [
      ['MODERATOR', 'GET /admin/users'], ['MODERATOR', 'GET /admin/payments'], ['SUPPORT', 'GET /admin/payments'], ['FINANCE', 'GET /admin/users'],
      ['FINANCE', 'GET /admin/reports'], ['OPERATIONS', 'GET /admin/admins'], ['FINANCE', 'GET /admin/audit-logs'], ['OPERATIONS', 'POST /admin/users/x/erase'],
    ];
    for (const [role, r] of denied) expect([role, r, (await call(r.replace(' ', ` ${V1}`), (await adminAuth(role)).auth)).status]).toEqual([role, r, 403]);
  });
});

describe('6. people see only their own records', () => {
  t('chats, tickets, notifications, jobs and sessions of others are not readable or changeable', async () => {
    const pro = await makeProvider({ lat: 12.9, lng: 77.6 });
    const owner = await loginPhone();
    const stranger = await loginPhone();
    const chat = await api().post(`${V1}/conversations`).set(owner.auth).send({ providerId: pro.providerId, message: 'Hello there' });
    expect([200, 201]).toContain(chat.status);
    const chatId = (await prisma.conversation.findFirstOrThrow({ where: { customerId: owner.userId } })).id;
    await api().get(`${V1}/conversations/${chatId}/messages`).set(owner.auth).expect(200);
    for (const path of [`/conversations/${chatId}`, `/conversations/${chatId}/messages`]) {
      const r = await api().get(`${V1}${path}`).set(stranger.auth);
      expect([403, 404]).toContain(r.status);
      expect(JSON.stringify(r.body)).not.toContain('Hello there');
    }
    expect([403, 404]).toContain((await api().post(`${V1}/conversations/${chatId}/messages`).set(stranger.auth).send({ body: 'hi' })).status);

    const ticket = (await api().post(`${V1}/support/tickets`).set(owner.auth).send({ category: 'OTHER', subject: 'Private matter', message: 'Only for the team' }).expect(201)).body.data.id;
    await api().get(`${V1}/support/tickets/${ticket}`).set(stranger.auth).expect(404);
    await api().post(`${V1}/support/tickets/${ticket}/messages`).set(stranger.auth).send({ body: 'hi' }).expect(404);
    expect((await api().get(`${V1}/support/tickets`).set(stranger.auth).expect(200)).body.data).toEqual([]);

    const n = await prisma.notification.findFirstOrThrow({ where: { userId: pro.userId } });
    await api().post(`${V1}/notifications/${n.id}/read`).set(stranger.auth);
    await api().delete(`${V1}/notifications/${n.id}`).set(stranger.auth);
    expect(await prisma.notification.findUnique({ where: { id: n.id } })).toMatchObject({ readAt: null });

    const service = await prisma.serviceOffering.findFirstOrThrow({ where: { providerId: pro.providerId } });
    const other = await makeProvider({ lat: 12.9, lng: 77.6 });
    await api().delete(`${V1}/providers/me/services/${service.id}`).set(other.auth).expect(404);
    expect((await api().get(`${V1}/users/me/export`).set(stranger.auth).expect(200)).text).not.toContain(owner.phone);
  });

  t('public profiles never carry private details', async () => {
    const pro = await makeProvider({ lat: 12.9, lng: 77.6 });
    await prisma.providerProfile.update({ where: { id: pro.providerId }, data: { contactEmail: 'private@example.test', licenceNumber: seal('LIC-778899'), aadhaarLast4: '4321', aadhaarHash: `h${rand(20)}` } });
    const text = (await api().get(`${V1}/providers/${pro.slug}`).expect(200)).text;
    for (const secret of [pro.phone, 'private@example.test', 'LIC-778899', '4321', 'aadhaar', 'enc1:']) expect(text).not.toContain(secret);
  });
});

describe('7, 14, 19. transport, headers and errors in production', () => {
  const prod = createApp(true);
  it('redirects plain HTTP reads, refuses anything that carries data, and keeps health open', async () => {
    const r = await request(prod).get('/api/v1/jobs?x=1').set('Host', 'api.example.test').set('X-Forwarded-Proto', 'http').expect(308);
    expect(r.headers.location).toBe('https://api.example.test/api/v1/jobs?x=1');
    await request(prod).post('/api/v1/auth/email/request').set('X-Forwarded-Proto', 'http').send({ email: 'a@example.test' }).expect(403);
    await request(prod).get('/api/v1/users/me/export').set('X-Forwarded-Proto', 'http').set('Authorization', 'Bearer x').expect(403);
    const h = await request(prod).get('/health').expect(200);
    expect(h.headers['strict-transport-security']).toContain('max-age=63072000');
    expect(h.headers['x-content-type-options']).toBe('nosniff');
    expect(h.headers['x-powered-by']).toBeUndefined();
  });

  it('hides internal details', async () => {
    vi.spyOn(prisma.category, 'findMany').mockRejectedValue(new Error('connect postgresql://secret-host failed at line 9') as never);
    const r = await request(prod).get('/api/v1/categories').set('X-Forwarded-Proto', 'https').expect(500);
    expect(r.body).toEqual({ data: null, error: { code: 'INTERNAL', message: 'Something went wrong' } });
    const bad = await request(prod).post('/api/v1/auth/refresh').set('X-Forwarded-Proto', 'https').set('Content-Type', 'application/json').send('{"a":').expect(400);
    expect(bad.body.error.message).toBe('Malformed JSON body');
  });
});

describe('8. private fields and logs', () => {
  it('encrypts and reads back, still reads old plain values, and rejects tampering', () => {
    const s = seal('KA-LIC-12345');
    expect(s).not.toContain('KA-LIC');
    expect(seal('KA-LIC-12345')).not.toBe(s);
    expect(open(s)).toBe('KA-LIC-12345');
    expect(open('KA-OLD-1')).toBe('KA-OLD-1');
    expect(open(null)).toBeNull();
    const cut = Buffer.from(s.slice(5), 'base64url');
    cut[cut.length - 1]! ^= 1;
    expect(open(`enc1:${cut.toString('base64url')}`)).toBeNull();
  });

  t('a licence number is stored encrypted and shown to its owner', async () => {
    const pro = await makeProvider({ lat: 12.9, lng: 77.6 });
    const r = await api().patch(`${V1}/providers/me`).set(pro.auth).send({ licenceStatus: 'YES', licenceNumber: 'LIC-5550001' }).expect(200);
    expect(r.body.data.details.licenceNumber).toBe('LIC-5550001');
    expect((await prisma.providerProfile.findUniqueOrThrow({ where: { id: pro.providerId } })).licenceNumber).toMatch(/^enc1:/);
  });

  t('licence numbers saved before encryption get encrypted', async () => {
    const pro = await makeProvider({ lat: 12.9, lng: 77.6 });
    await prisma.providerProfile.update({ where: { id: pro.providerId }, data: { licenceNumber: 'OLD-PLAIN-1' } });
    await sealOldFields();
    const stored = (await prisma.providerProfile.findUniqueOrThrow({ where: { id: pro.providerId } })).licenceNumber;
    expect(stored).toMatch(/^enc1:/);
    expect(open(stored)).toBe('OLD-PLAIN-1');
    expect(await sealOldFields()).toEqual({ licences: 0, apple: 0 });
  });

  it('logs hide passwords, tokens, codes and contact details', async () => {
    const lines: string[] = [];
    const { pino } = await import('pino');
    const log = pino({ redact: LOG_REDACT }, { write: (s: string) => { lines.push(s); } });
    log.info({ password: 'SECRETVAL', body: { password: 'SECRETVAL', refreshToken: 'SECRETVAL', code: 'SECRETVAL', email: 'SECRETVAL', phone: 'SECRETVAL', aadhaar: 'SECRETVAL' }, req: { headers: { authorization: 'SECRETVAL' } } }, 'x');
    expect(lines.join()).not.toContain('SECRETVAL');
  });

  it('stored payment events leave out the payer\'s contact and card', () => {
    const p = { event: 'x', payload: { payment: { entity: { id: 'pay_1', amount: 100, email: 'a@b.c', contact: '+9199', card: { last4: '1111' }, vpa: 'a@upi' } } } };
    expect(withoutContact(p)).toEqual({ event: 'x', payload: { payment: { entity: { id: 'pay_1', amount: 100 } } } });
  });

  t('old codes are removed, and their emails no longer hold them', async () => {
    const email = uniqueEmail();
    await api().post(`${V1}/auth/email/request`).send({ email }).expect(200);
    const past = new Date(Date.now() - 2 * 86_400_000);
    await prisma.otpChallenge.updateMany({ where: { phone: email }, data: { expiresAt: past } });
    await prisma.emailLog.updateMany({ where: { to: email }, data: { createdAt: past } });
    await purgeCodes();
    expect(await prisma.otpChallenge.count({ where: { phone: email } })).toBe(0);
    expect((await prisma.emailLog.findFirst({ where: { to: email } }))?.vars ?? null).toBeNull();
  });
});

describe('10. deletion', () => {
  /** Tables that still name a deleted person after erasure, looked up by text in every column of every table. */
  async function traces(marks: string[]) {
    const tables = Prisma.dmmf.datamodel.models.map((m) => m.name);
    const found: string[] = [];
    for (const name of tables) {
      for (const mark of marks) {
        const [row] = await prisma.$queryRaw<{ n: bigint }[]>`SELECT count(*) AS n FROM ${Prisma.raw(`"${name}"`)} t WHERE t::text LIKE ${`%${mark}%`}`;
        if (row!.n > 0n) found.push(`${name}: ${mark}`);
      }
    }
    return found;
  }

  async function fullAccount() {
    const mark = `Zq${rand(9)}`;
    const pro = await makeProvider({ lat: 12.9, lng: 77.6, name: `${mark} Pro` });
    const peer = await makeProvider({ lat: 12.9, lng: 77.6 });
    const email = `${mark.toLowerCase()}@example.test`;
    const cat = await anyCategory();
    await prisma.user.update({ where: { id: pro.userId }, data: { name: `${mark} Name`, email, city: `${mark} City` } });
    const providerId = pro.providerId;
    await prisma.providerProfile.update({ where: { id: providerId }, data: { bio: mark, city: mark, contactEmail: email, voiceIntroUrl: `https://x.test/${mark}`, licenceNumber: mark, aadhaarHash: mark, statusMessage: mark, autoReplyText: mark, quickReplies: [mark], areasServed: [mark], qualifications: [mark], languages: [mark] } });
    await prisma.authIdentity.create({ data: { userId: pro.userId, provider: 'GOOGLE', providerUserId: mark, email } });
    await prisma.otpChallenge.create({ data: { phone: email, codeHash: mark, expiresAt: new Date() } as Prisma.OtpChallengeUncheckedCreateInput });
    await prisma.emailLog.create({ data: { dedupeKey: `x:${mark}`, to: email, template: 'otp-code', vars: { name: mark } } });
    await prisma.session.updateMany({ where: { userId: pro.userId }, data: { userAgent: mark, deviceName: mark } });
    await prisma.portfolioItem.create({ data: { providerId, kind: 'IMAGE', url: `https://x.test/${mark}`, title: mark, description: mark } });
    await prisma.jobPosting.create({ data: { providerId, title: mark, description: mark } });
    await prisma.verification.create({ data: { providerId, type: 'IDENTITY', documentUrl: `https://x.test/${mark}`, label: mark } });
    await prisma.sectorRequest.create({ data: { userId: pro.userId, name: mark } });
    await prisma.liveRequest.create({ data: { customerId: pro.userId, categoryId: cat.id, lat: 1, lng: 1, note: mark, expiresAt: new Date() } });
    await prisma.recentSearch.create({ data: { userId: pro.userId, query: mark } as Prisma.RecentSearchUncheckedCreateInput });
    await prisma.report.create({ data: { reporterId: pro.userId, targetType: 'PROVIDER', targetId: peer.providerId, reason: 'SPAM', details: mark } });
    await api().post(`${V1}/support/tickets`).set(pro.auth).send({ category: 'OTHER', subject: `Subject ${mark}`, message: `Message ${mark}` }).expect(201);
    expect((await api().post(`${V1}/conversations`).set(pro.auth).send({ providerId: peer.providerId, message: `Hi from ${mark}` })).status).toBeLessThan(300);
    return { ...pro, email, marks: [mark, mark.toLowerCase(), pro.phone] };
  }

  t('in-app deletion leaves no trace of the person in any table', async () => {
    const a = await fullAccount();
    expect((await traces(a.marks)).length).toBeGreaterThan(12);
    await api().delete(`${V1}/users/me`).set(a.auth).expect(200);
    expect(await traces(a.marks)).toEqual([]);
    await api().get(`${V1}/users/me/export`).set(a.auth).expect(401);
    await api().get(`${V1}/providers/${a.slug}`).expect(404);
  });

  t('admin erase does the same, only for super admins, and is recorded', async () => {
    const a = await fullAccount();
    const { a: admin, auth } = await adminAuth();
    const url = `${V1}/admin/users/${a.userId}/erase`;
    await api().post(url).set((await adminAuth('SUPPORT')).auth).send({ reason: 'asked by email', confirm: 'ERASE' }).expect(403);
    await api().post(url).set(auth).send({ reason: 'asked by email' }).expect(422);
    await api().post(url).set(auth).send({ reason: 'asked by email', confirm: 'ERASE' }).expect(200);
    expect(await traces(a.marks)).toEqual([]);
    expect(await actions(admin.id)).toContain('USER_ERASE');
    await api().post(url).set(auth).send({ reason: 'asked by email', confirm: 'ERASE' }).expect(404);
  });
});

describe('11, 12. links and uploads', () => {
  it('refuses links that run code', () => {
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'vbscript:x']) {
      expect(UpdateMeSchema.safeParse({ avatarUrl: bad }).success).toBe(false);
      expect(SubmitVerificationSchema.safeParse({ type: 'IDENTITY', documentUrl: bad }).success).toBe(false);
    }
    expect(UpdateMeSchema.safeParse({ avatarUrl: 'https://res.cloudinary.com/x/a.jpg' }).success).toBe(true);
  });

  it('reads the real type from the file itself', () => {
    const pad = (b: Buffer) => Buffer.concat([b, Buffer.alloc(16)]);
    expect(sniffType(pad(Buffer.from([0xff, 0xd8, 0xff, 0xe0])))).toBe('image/jpeg');
    expect(sniffType(pad(Buffer.from('%PDF-1.7')))).toBe('application/pdf');
    expect(contentMatches('image/png', pad(Buffer.from('<svg onload=alert(1)>')))).toBe(false);
    expect(contentMatches('image/jpeg', pad(Buffer.from('%PDF-1.7')))).toBe(false);
    for (const f of Object.values(UPLOAD_FORMATS)) expect(f).not.toMatch(/svg|html|js/);
  });

  t('the upload route refuses a page dressed up as a photo', async () => {
    const s = await loginPhone();
    const sig = (await api().post(`${V1}/media/sign`).set(s.auth).send({ purpose: 'AVATAR', contentType: 'image/png' }).expect(200)).body.data;
    if (!sig.fields.token) return; // real Cloudinary keys in this environment: it checks the file itself
    const send = (body: Buffer) => api().post(`${V1}/media/local-upload`).field('payload', sig.fields.payload).field('token', sig.fields.token).attach('file', body, { filename: 'a.png', contentType: 'image/png' });
    const r = await send(Buffer.from('<html><script>alert(1)</script></html>'));
    expect(r.status).toBe(422);
    expect(r.body.error.code).toBe('UNSUPPORTED_TYPE');
  });
});

describe('13, 20. limits and monitoring', () => {
  t('sign-in, admin sign-in and reset are limited, with a warning in the logs', async () => {
    process.env.RATE_LIMIT_IN_TEST = '1';
    const warn = vi.spyOn(logger, 'warn');
    const fresh = createApp();
    const until429 = async (path: string, body: object, max: number) => {
      for (let i = 0; i <= max; i++) {
        const r = await request(fresh).post(`${V1}${path}`).send(body);
        if (r.status === 429) return r.body.error.code as string;
      }
      return 'never';
    };
    expect(await until429('/auth/email/verify', {}, 20)).toBe('RATE_LIMITED');
    expect(await until429('/admin/auth/login', {}, 10)).toBe('RATE_LIMITED');
    expect(await until429('/admin/auth/forgot', {}, 5)).toBe('RATE_LIMITED');
    // Refresh has its own, larger allowance: a busy shared address must not sign people out.
    expect((await request(fresh).post(`${V1}/auth/refresh`).send({})).status).not.toBe(429);
    expect(warn.mock.calls.map((c) => (c[0] as { limiter?: string }).limiter)).toEqual(expect.arrayContaining(['sign-in', 'admin-login', 'admin-reset']));
  });

  t('health answers without the database, and /health/db with it', async () => {
    await api().get('/health').expect(200, { ok: true });
    await api().get('/health/db').expect(200, { ok: true });
  });
});
