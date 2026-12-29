import { beforeAll, describe, expect, it, vi } from 'vitest';

// Local fake DigiLocker for this file only, before the app reads its settings.
vi.hoisted(() => { process.env.DIGILOCKER = 'mock'; });

import { prisma } from '../src/lib/core';
import { namesMatch } from '../src/integrations/digilocker';
import { ID_CHECK_DAILY_LIMIT } from '../src/modules/providers/id-check';
import { V1, api, dbReady, makeProvider } from './helpers';

let ready = false;
beforeAll(async () => { ready = await dbReady(); });
const t = (name: string, fn: () => Promise<void>) => it(name, async (ctx) => (ready ? fn() : ctx.skip()));

describe('name match', () => {
  it('ignores order, case and initials', () => {
    expect(namesMatch('Ramesh K', 'KOTHA RAMESH')).toBe(true);
    expect(namesMatch('Shaik Faazil Rayhaan', 'SHAIK FAAZIL RAYHAAN')).toBe(true);
    expect(namesMatch('Faazil Rayhaan', 'Shaik Faazil Rayhaan')).toBe(true);
  });
  it('rejects different people', () => {
    expect(namesMatch('Suresh Kumar', 'Ramesh Rao')).toBe(false);
    expect(namesMatch('Ravi Kumar', 'Ravi Teja')).toBe(false);
    expect(namesMatch('', 'Ramesh')).toBe(false);
  });
});

const decide = (url: string, allow: boolean) => {
  const ref = new URL(url).searchParams.get('ref')!;
  return api().get(`${V1}/providers/id-check/mock/decide`).query({ ref, allow: allow ? 1 : 0 }).expect(302);
};

describe('ID check with DigiLocker', () => {
  t('a matching name gets ID verified, once, with no Aadhaar details kept', async () => {
    const p = await makeProvider({ lat: 12.9, lng: 77.6, name: 'Ramesh Kotha' });
    const s0 = await api().get(`${V1}/providers/me/id-check`).set(p.auth).expect(200);
    expect(s0.body.data).toMatchObject({ available: true, identity: 'NONE', last: null });

    const st = await api().post(`${V1}/providers/me/id-check`).set(p.auth).expect(201);
    const { ref, url } = st.body.data;
    // Not back from DigiLocker yet
    expect((await api().post(`${V1}/providers/me/id-check/${ref}/finish`).set(p.auth).expect(200)).body.data.status).toBe('STARTED');

    await decide(url, true);
    const back = await api().get(`${V1}/providers/id-check/return`).query({ ref }).expect(200);
    expect(back.text).toContain(`help://id-check?ref=${ref}`);

    const fin = await api().post(`${V1}/providers/me/id-check/${ref}/finish`).set(p.auth).expect(200);
    expect(fin.body.data.status).toBe('VERIFIED');
    const again = await api().post(`${V1}/providers/me/id-check/${ref}/finish`).set(p.auth).expect(200);
    expect(again.body.data.status).toBe('VERIFIED');

    const prof = await prisma.providerProfile.findUniqueOrThrow({ where: { id: p.providerId } });
    expect(prof.identityVerified).toBe(true);
    expect(prof.aadhaarLast4).toBe('4321');
    expect(await prisma.verification.count({ where: { providerId: p.providerId, type: 'IDENTITY', status: 'APPROVED' } })).toBe(1);
    // The public card shows the badge
    const pub = await api().get(`${V1}/providers/${p.slug}`).expect(200);
    expect(JSON.stringify(pub.body.data)).not.toContain('4321');
    // Already verified: no second paid check
    await api().post(`${V1}/providers/me/id-check`).set(p.auth).expect(409);
  });

  t('a different name goes to an admin instead of failing', async () => {
    const p = await makeProvider({ lat: 12.9, lng: 77.6, name: 'Suresh Naidu' });
    const { ref, url } = (await api().post(`${V1}/providers/me/id-check`).set(p.auth).expect(201)).body.data;
    await prisma.providerProfile.update({ where: { id: p.providerId }, data: { displayName: 'Ganesh Electricals' } });
    await decide(url, true);
    expect((await api().post(`${V1}/providers/me/id-check/${ref}/finish`).set(p.auth).expect(200)).body.data.status).toBe('REVIEW');
    const v = await prisma.verification.findFirstOrThrow({ where: { providerId: p.providerId, type: 'IDENTITY' } });
    expect(v.status).toBe('PENDING');
    expect(v.label).toContain('SURESH NAIDU');
    expect((await prisma.providerProfile.findUniqueOrThrow({ where: { id: p.providerId } })).identityVerified).toBe(false);
    expect((await api().get(`${V1}/providers/me/id-check`).set(p.auth).expect(200)).body.data.identity).toBe('PENDING');
  });

  t('saying no in DigiLocker explains how to try again', async () => {
    const p = await makeProvider({ lat: 12.9, lng: 77.6 });
    const { ref, url } = (await api().post(`${V1}/providers/me/id-check`).set(p.auth).expect(201)).body.data;
    await decide(url, false);
    const fin = await api().post(`${V1}/providers/me/id-check/${ref}/finish`).set(p.auth).expect(200);
    expect(fin.body.data).toMatchObject({ status: 'FAILED' });
    expect(fin.body.data.reason).toContain('Allow');
  });

  t('someone else cannot finish your check, and starts are limited per day', async () => {
    const a = await makeProvider({ lat: 12.9, lng: 77.6 });
    const b = await makeProvider({ lat: 12.9, lng: 77.6 });
    const { ref } = (await api().post(`${V1}/providers/me/id-check`).set(a.auth).expect(201)).body.data;
    await api().post(`${V1}/providers/me/id-check/${ref}/finish`).set(b.auth).expect(404);
    for (let i = 1; i < ID_CHECK_DAILY_LIMIT; i++) await api().post(`${V1}/providers/me/id-check`).set(a.auth).expect(201);
    await api().post(`${V1}/providers/me/id-check`).set(a.auth).expect(429);
  });
});
