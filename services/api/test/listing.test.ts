import { beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/core';
import { env } from '../src/config/env';
import { V1, api, dbReady, loginPhone } from './helpers';

let ready = false;
beforeAll(async () => {
  ready = await dbReady();
  if (!ready) console.warn('SKIPPED listing tests: database not reachable');
});
const t = (name: string, fn: () => Promise<void>) => it(name, async (ctx) => (ready ? fn() : ctx.skip()));

/** Valid Verhoeff Aadhaar test numbers (format-valid only, not real people). */
const AADHAAR = ['234123412346', '499118665246', '987654321096'];
async function leafCategory(nameLike?: RegExp) {
  const all = await prisma.category.findMany({ where: { parentId: { not: null } }, select: { id: true, name: true } });
  return (nameLike ? all.find((c) => nameLike.test(c.name)) : all.find((c) => !/doctor|lawyer|advocate|medical|pharm|nurse|architect|chartered|account/i.test(c.name)))!;
}
const body = (catId: string, aadhaar: string, extra: Record<string, unknown> = {}) => ({
  displayName: 'Test Farmer', avatarUrl: 'https://example.com/test-avatar.jpg', primaryCategoryId: catId, experienceYears: 7,
  serviceDelivery: 'WORKPLACE', city: 'Bengaluru', pinCode: '560001', locality: 'Ashokanagar', lat: 12.97, lng: 77.6, aadhaar, ...extra,
});

describe('one-page listing (POST /providers/me/quick)', () => {
  t('creates, publishes and stores only Aadhaar last 4 + hash', async () => {
    const s = await loginPhone();
    const cat = await leafCategory();
    await prisma.providerProfile.updateMany({ where: { aadhaarLast4: '2346' }, data: { aadhaarHash: null, aadhaarLast4: null } });
    const r = await api().post(`${V1}/providers/me/quick`).set(s.auth).send(body(cat.id, '2341 2341 2346')).expect(200);
    expect(r.body.data.status).toBe('PUBLISHED');
    expect(r.body.data.details.aadhaarLast4).toBe('2346');
    expect(JSON.stringify(r.body)).not.toContain('234123412346');
    const row = await prisma.providerProfile.findFirstOrThrow({ where: { userId: s.userId }, select: { aadhaarLast4: true, aadhaarHash: true, id: true } });
    expect(row.aadhaarLast4).toBe('2346');
    expect(row.aadhaarHash).toMatch(/^[0-9a-f]{64}$/);
    expect(await prisma.availabilityRule.count({ where: { providerId: row.id } })).toBe(6);
    // Not discoverable until a plan is active.
    const me = await api().get(`${V1}/providers/me`).set(s.auth).expect(200);
    expect(me.body.data.isDiscoverable).toBe(false);
  });

  t('rejects a mistyped Aadhaar and a duplicate one', async () => {
    const cat = await leafCategory();
    const a = await loginPhone();
    await api().post(`${V1}/providers/me/quick`).set(a.auth).send(body(cat.id, '234123412345')).expect(422);
    await prisma.providerProfile.updateMany({ where: { aadhaarLast4: '5246' }, data: { aadhaarHash: null, aadhaarLast4: null } });
    await api().post(`${V1}/providers/me/quick`).set(a.auth).send(body(cat.id, AADHAAR[1]!)).expect(200);
    const b = await loginPhone();
    const dup = await api().post(`${V1}/providers/me/quick`).set(b.auth).send(body(cat.id, AADHAAR[1]!)).expect(409);
    expect(dup.body.error.code).toBe('AADHAAR_TAKEN');
  });

  t('the simple form needs no Aadhaar, licence or delivery; saves skills and about', async () => {
    const cat = await leafCategory(/doctor|lawyer|advocate/i) ?? await leafCategory();
    const s = await loginPhone();
    const b = body(cat!.id, '', { skills: ['C++', 'DSA'], bio: 'Eager to learn and help others.' }) as Record<string, unknown>;
    delete b.aadhaar; delete b.serviceDelivery;
    const r = await api().post(`${V1}/providers/me/quick`).set(s.auth).send(b).expect(200);
    expect(r.body.data.skills).toEqual(expect.arrayContaining(['C++', 'DSA']));
    expect(r.body.data.bio).toBe('Eager to learn and help others.');
    expect(r.body.data.details.aadhaarLast4).toBeNull();
    expect(r.body.data.stateCode).toBe('KA');
  });
});

describe('demo payment (POST /subscriptions/demo-pay)', () => {
  t('is refused unless PAYMENTS_MODE=demo', async () => {
    const s = await loginPhone();
    const plan = await prisma.subscriptionPlan.findFirstOrThrow({ where: { code: 'PRO_MONTHLY' } });
    const prev = env.PAYMENTS_MODE;
    env.PAYMENTS_MODE = 'razorpay';
    try {
      const r = await api().post(`${V1}/subscriptions/demo-pay`).set(s.auth).send({ planId: plan.id });
      expect(r.status).toBe(403);
    } finally { env.PAYMENTS_MODE = prev; }
  });

  t('activates the plan and makes the listing discoverable in demo mode', async () => {
    const s = await loginPhone();
    const cat = await leafCategory();
    await prisma.providerProfile.updateMany({ where: { aadhaarLast4: '2346' }, data: { aadhaarHash: null, aadhaarLast4: null } });
    await api().post(`${V1}/providers/me/quick`).set(s.auth).send(body(cat.id, AADHAAR[0]!)).expect(200);
    const plan = await prisma.subscriptionPlan.findFirstOrThrow({ where: { code: 'PRO_MONTHLY' } });
    const prev = env.PAYMENTS_MODE;
    env.PAYMENTS_MODE = 'demo';
    try {
      const mode = await api().get(`${V1}/subscriptions/mode`).expect(200);
      expect(mode.body.data.mode).toBe('demo');
      const r = await api().post(`${V1}/subscriptions/demo-pay`).set(s.auth).send({ planId: plan.id }).expect(200);
      expect(r.body.data.status).toBe('ACTIVE');
      expect(r.body.data.entitled).toBe(true);
      const me = await api().get(`${V1}/providers/me`).set(s.auth).expect(200);
      expect(me.body.data.isDiscoverable).toBe(true);
      const pays = await api().get(`${V1}/payments/me`).set(s.auth).expect(200);
      expect(pays.body.data[0]).toMatchObject({ amountPaise: plan.pricePaise, status: 'CAPTURED', method: 'demo' });
      // A second demo payment while active is refused.
      await api().post(`${V1}/subscriptions/demo-pay`).set(s.auth).send({ planId: plan.id }).expect(409);
    } finally { env.PAYMENTS_MODE = prev; }
  });
});
