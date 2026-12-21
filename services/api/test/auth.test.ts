import { beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/core';
import { getLastOtpForTest } from '../src/modules/auth/otp';
import { V1, api, dbReady, loginEmail, loginPhone, uniqueEmail } from './helpers';

let ready = false;
beforeAll(async () => {
  ready = await dbReady();
  if (!ready) console.warn('SKIPPED auth tests: database not reachable (set TEST_DATABASE_URL)');
});
const t = (name: string, fn: () => Promise<void>) => it(name, async (ctx) => (ready ? fn() : ctx.skip()));

describe('phone OTP + sessions', () => {
  t('logs in with OTP, rotates refresh tokens and detects reuse', async () => {
    const s = await loginPhone();
    const me = await api().get(`${V1}/auth/me`).set(s.auth).expect(200);
    expect(me.body.data.id).toBe(s.userId);

    const r1 = await api().post(`${V1}/auth/refresh`).send({ refreshToken: s.refresh }).expect(200);
    const second = r1.body.data.refreshToken;
    expect(second).not.toBe(s.refresh);

    // reusing the already-rotated token is rejected and revokes the whole family
    await api().post(`${V1}/auth/refresh`).send({ refreshToken: s.refresh }).expect(401);
    await api().post(`${V1}/auth/refresh`).send({ refreshToken: second }).expect(401);
  });

  t('rejects a wrong OTP', async () => {
    const phone = `+9198${Math.floor(10000000 + Math.random() * 89999999)}`;
    await api().post(`${V1}/auth/otp/request`).send({ phone }).expect(200);
    const real = getLastOtpForTest(phone)!;
    const wrong = real === '000000' ? '111111' : '000000';
    const res = await api().post(`${V1}/auth/otp/verify`).send({ phone, code: wrong, platform: 'web' }).expect(400);
    expect(res.body.error.code).toBe('OTP_INVALID');
  });

  t('per-device logout only ends that session', async () => {
    const phone = `+9197${Math.floor(10000000 + Math.random() * 89999999)}`;
    const a = await loginPhone(phone, 'android', 'Pixel');
    // second device: needs a new code (cooldown applies per phone, so clear it)
    await prisma.otpChallenge.deleteMany({ where: { phone } });
    const b = await loginPhone(phone, 'ios', 'iPhone');
    expect(b.userId).toBe(a.userId);

    await api().post(`${V1}/auth/logout`).set(a.auth).expect(200);
    await api().get(`${V1}/auth/me`).set(a.auth).expect(401);
    await api().get(`${V1}/auth/me`).set(b.auth).expect(200);

    const sessions = await api().get(`${V1}/auth/sessions`).set(b.auth).expect(200);
    const other = sessions.body.data.find((x: { current: boolean }) => !x.current);
    expect(other).toBeUndefined(); // device A already ended
  });
});

describe('email OTP', () => {
  t('creates an account on first verify and signs the same user in next time', async () => {
    const email = uniqueEmail();
    const first = await loginEmail(email);
    const me = await api().get(`${V1}/auth/me`).set(first.auth).expect(200);
    expect(me.body.data.emailVerified).toBe(true);
    expect(me.body.data.linked.email).toBe(true);
    await prisma.otpChallenge.deleteMany({ where: { phone: email } });
    const again = await loginEmail(email);
    expect(again.userId).toBe(first.userId);
    // welcome email queued exactly once
    expect(await prisma.emailLog.count({ where: { dedupeKey: `welcome:${first.userId}` } })).toBe(1);
  });

  t('links to an existing account that owns the verified email', async () => {
    const email = uniqueEmail();
    const phoneUser = await loginPhone();
    await prisma.user.update({ where: { id: phoneUser.userId }, data: { email, emailVerified: true } });
    const viaEmail = await loginEmail(email);
    expect(viaEmail.userId).toBe(phoneUser.userId);
  });

  t('linkEmail refuses an email owned by another account (409 IDENTITY_TAKEN)', async () => {
    const email = uniqueEmail();
    await loginEmail(email); // owner
    const other = await loginPhone();
    await prisma.otpChallenge.deleteMany({ where: { phone: email } }); // skip resend cooldown
    await api().post(`${V1}/auth/email/request`).send({ email }).expect(200);
    const res = await api().post(`${V1}/auth/link/email`).set(other.auth).send({ email, code: getLastOtpForTest(email) }).expect(409);
    expect(res.body.error.code).toBe('IDENTITY_TAKEN');
  });

  t('linkEmail attaches a free email to a phone account (recovery path)', async () => {
    const email = uniqueEmail();
    const s = await loginPhone();
    await api().post(`${V1}/auth/email/request`).send({ email }).expect(200);
    const res = await api().post(`${V1}/auth/link/email`).set(s.auth).send({ email, code: getLastOtpForTest(email) }).expect(200);
    expect(res.body.data.linked.email).toBe(true);
    await prisma.otpChallenge.deleteMany({ where: { phone: email } });
    const viaEmail = await loginEmail(email);
    expect(viaEmail.userId).toBe(s.userId);
  });
});

describe('Sign in with Apple', () => {
  t('rejects a token that is not signed by Apple', async () => {
    await api().post(`${V1}/auth/apple`).send({ identityToken: 'eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJ4In0.bad-signature-bad', platform: 'ios' }).expect(401);
  });

  t('creates the account once, fills the name later, and links a verified email account', async () => {
    const { upsertAppleUser } = await import('../src/modules/auth/service');
    const sub = `apple-${Date.now()}`;
    const relay = `${sub}@privaterelay.appleid.com`;
    const id1 = await upsertAppleUser({ sub, email: relay, emailVerified: true });
    const id2 = await upsertAppleUser({ sub, email: null, emailVerified: false }, 'Test Person');
    expect(id2).toBe(id1);
    const u = await prisma.user.findUniqueOrThrow({ where: { id: id1 } });
    expect(u.name).toBe('Test Person');
    expect(u.email).toBe(relay);

    const email = uniqueEmail();
    const existing = await loginEmail(email);
    const linked = await upsertAppleUser({ sub: `${sub}-b`, email, emailVerified: true });
    expect(linked).toBe(existing.userId);
    const me = await api().get(`${V1}/auth/me`).set(existing.auth).expect(200);
    expect(me.body.data.linked.apple).toBe(true);
  });
});

describe('store review login', () => {
  t('the review email signs in with the fixed code and no other email does', async () => {
    const { env } = await import('../src/config/env');
    const before = { e: env.REVIEW_LOGIN_EMAIL, c: env.REVIEW_LOGIN_CODE };
    env.REVIEW_LOGIN_EMAIL = 'review-test@help.local';
    env.REVIEW_LOGIN_CODE = '246810';
    try {
      await prisma.otpChallenge.deleteMany({ where: { phone: 'review-test@help.local' } });
      await api().post(`${V1}/auth/email/request`).send({ email: 'Review-Test@help.local' }).expect(200);
      expect(getLastOtpForTest('review-test@help.local')).toBeUndefined(); // nothing was delivered
      const ok = await api().post(`${V1}/auth/email/verify`).send({ email: 'review-test@help.local', code: '246810', platform: 'ios' }).expect(200);
      expect(ok.body.data.tokens.accessToken).toBeTruthy();
      const other = uniqueEmail();
      await api().post(`${V1}/auth/email/request`).send({ email: other }).expect(200);
      await api().post(`${V1}/auth/email/verify`).send({ email: other, code: '246810', platform: 'ios' }).expect(400);
    } finally {
      env.REVIEW_LOGIN_EMAIL = before.e;
      env.REVIEW_LOGIN_CODE = before.c;
    }
  });
});
