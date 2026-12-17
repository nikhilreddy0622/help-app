import { beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/core';
import { env } from '../src/config/env';
import { V1, api, dbReady, loginPhone } from './helpers';

let ready = false;
beforeAll(async () => {
  ready = await dbReady();
  if (!ready) console.warn('SKIPPED identity tests: database not reachable');
});
const t = (name: string, fn: () => Promise<void>) => it(name, async (ctx) => (ready ? fn() : ctx.skip()));

/** A listed, paid (demo) professional. Uses a format-valid test Aadhaar, freed first. */
async function listedPro(aadhaar = '987654321096') {
  const s = await loginPhone();
  const cat = (await prisma.category.findMany({ where: { parentId: { not: null } }, select: { id: true, name: true } }))
    .find((c) => !/doctor|lawyer|advocate|medical|pharm|nurse|architect|chartered|account/i.test(c.name))!;
  await prisma.providerProfile.updateMany({ where: { aadhaarLast4: aadhaar.slice(-4) }, data: { aadhaarHash: null, aadhaarLast4: null } });
  await api().post(`${V1}/providers/me/quick`).set(s.auth).send({
    displayName: 'Test Tailor', avatarUrl: 'https://example.com/test-avatar.jpg', primaryCategoryId: cat.id, experienceYears: 4,
    serviceDelivery: 'WORKPLACE', city: 'Bengaluru', pinCode: '560001', locality: 'Ashokanagar', lat: 12.97, lng: 77.6, aadhaar,
  }).expect(200);
  const plan = await prisma.subscriptionPlan.findFirstOrThrow({ where: { code: 'PRO_MONTHLY' } });
  const prev = env.PAYMENTS_MODE;
  env.PAYMENTS_MODE = 'demo';
  try { await api().post(`${V1}/subscriptions/demo-pay`).set(s.auth).send({ planId: plan.id }).expect(200); } finally { env.PAYMENTS_MODE = prev; }
  const me = (await api().get(`${V1}/providers/me`).set(s.auth).expect(200)).body.data;
  return { s, me };
}

describe('help ID', () => {
  t('every listing gets a unique 8-digit help ID that opens the public page', async () => {
    const { me } = await listedPro();
    expect(me.helpId).toMatch(/^[1-9]\d{7}$/);
    const pub = await api().get(`${V1}/providers/${me.slug}`).expect(200);
    expect(pub.body.data.helpId).toBe(me.helpId);
    // Typed the way people read it off a card.
    const hit = await api().get(`${V1}/providers/id/${encodeURIComponent(`HLP ${me.helpId.slice(0, 4)} ${me.helpId.slice(4)}`)}`).expect(200);
    expect(hit.body.data).toEqual({ slug: me.slug });
    await api().get(`${V1}/providers/id/plumber`).expect(422);
    await api().get(`${V1}/providers/id/19999999`).expect((r) => expect([404]).toContain(r.status));
  });

  t('is stable across edits', async () => {
    const { s, me } = await listedPro('499118665246');
    await api().post(`${V1}/providers/me/quick`).set(s.auth).send({
      displayName: 'Test Tailor Renamed', avatarUrl: 'https://example.com/test-avatar.jpg', primaryCategoryId: me.primaryCategoryId, experienceYears: 5,
      serviceDelivery: 'WORKPLACE', city: 'Bengaluru', pinCode: '560001', locality: 'Ashokanagar', lat: 12.97, lng: 77.6, aadhaar: '499118665246',
    }).expect(200);
    const again = (await api().get(`${V1}/providers/me`).set(s.auth).expect(200)).body.data;
    expect(again.helpId).toBe(me.helpId);
  });
});

describe('neighbour recommendations', () => {
  t('one per person, can be taken back, never yourself, count is public', async () => {
    const { s: owner, me } = await listedPro();
    const a = await loginPhone();
    const b = await loginPhone();
    let r = await api().post(`${V1}/providers/${me.id}/recommend`).set(a.auth).expect(200);
    expect(r.body.data).toEqual({ recommended: true, count: 1 });
    r = await api().post(`${V1}/providers/${me.id}/recommend`).set(a.auth).expect(200); // twice = still one
    expect(r.body.data.count).toBe(1);
    r = await api().post(`${V1}/providers/${me.id}/recommend`).set(b.auth).expect(200);
    expect(r.body.data.count).toBe(2);
    const pub = await api().get(`${V1}/providers/${me.slug}`).set(a.auth).expect(200);
    expect(pub.body.data).toMatchObject({ recommendCount: 2, recommendedByMe: true });
    expect(JSON.stringify(pub.body)).not.toContain(a.userId); // who recommended is private
    r = await api().delete(`${V1}/providers/${me.id}/recommend`).set(a.auth).expect(200);
    expect(r.body.data).toEqual({ recommended: false, count: 1 });
    await api().post(`${V1}/providers/${me.id}/recommend`).set(owner.auth).expect(403);
    await api().post(`${V1}/providers/${me.id}/recommend`).expect(401);
  });
});

describe('voice intro', () => {
  t('saves and removes the voice intro, shown on the public page', async () => {
    const { s, me } = await listedPro();
    await api().put(`${V1}/providers/me/voice`).set(s.auth).send({ url: 'not a url' }).expect(422);
    await api().put(`${V1}/providers/me/voice`).set(s.auth).send({ url: 'https://example.com/voice.m4a' }).expect(200);
    expect((await api().get(`${V1}/providers/${me.slug}`).expect(200)).body.data.voiceIntroUrl).toBe('https://example.com/voice.m4a');
    await api().put(`${V1}/providers/me/voice`).set(s.auth).send({ url: null }).expect(200);
    expect((await api().get(`${V1}/providers/${me.slug}`).expect(200)).body.data.voiceIntroUrl).toBeNull();
  });

  t('audio uploads are accepted for the AUDIO purpose only', async () => {
    const s = await loginPhone();
    await api().post(`${V1}/media/sign`).set(s.auth).send({ purpose: 'AUDIO', contentType: 'audio/mp4' }).expect(200);
    await api().post(`${V1}/media/sign`).set(s.auth).send({ purpose: 'AVATAR', contentType: 'audio/mp4' }).expect(422);
  });
});

describe('recent searches', () => {
  t('one can be removed, or all cleared; never someone else’s', async () => {
    const a = await loginPhone();
    const b = await loginPhone();
    await prisma.recentSearch.createMany({ data: [{ userId: a.userId, query: 'plumber' }, { userId: a.userId, query: 'tutor' }, { userId: b.userId, query: 'farmer' }] });
    const list = (await api().get(`${V1}/users/me/recent-searches`).set(a.auth).expect(200)).body.data as { id: string; query: string }[];
    expect(list).toHaveLength(2);
    const bList = (await api().get(`${V1}/users/me/recent-searches`).set(b.auth).expect(200)).body.data as { id: string }[];
    await api().delete(`${V1}/users/me/recent-searches/${bList[0]!.id}`).set(a.auth).expect(200); // not mine: no effect
    expect((await api().get(`${V1}/users/me/recent-searches`).set(b.auth)).body.data).toHaveLength(1);
    await api().delete(`${V1}/users/me/recent-searches/${list[0]!.id}`).set(a.auth).expect(200);
    expect((await api().get(`${V1}/users/me/recent-searches`).set(a.auth)).body.data).toHaveLength(1);
    await api().delete(`${V1}/users/me/recent-searches`).set(a.auth).expect(200);
    expect((await api().get(`${V1}/users/me/recent-searches`).set(a.auth)).body.data).toHaveLength(0);
  });
});
