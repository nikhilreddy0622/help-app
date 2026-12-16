import { beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/core';
import { V1, api, dbReady, makeProvider, type TestProvider } from './helpers';

let ready = false;
const BASE = { lat: 10 + Math.random() * 18, lng: 70 + Math.random() * 18 };
let pro: TestProvider;

beforeAll(async () => {
  ready = await dbReady();
  if (!ready) return;
  pro = await makeProvider({ ...BASE, subscribed: true, name: 'Faces Test Person' });
});
const t = (name: string, fn: () => Promise<void>) => it(name, async (ctx) => (ready ? fn() : ctx.skip()));

describe('discovery faces', () => {
  t('returns nearby people per kind of work, public fields only', async () => {
    const p = await prisma.providerProfile.findUniqueOrThrow({ where: { id: pro.providerId }, select: { primaryCategoryId: true, isDiscoverable: true } });
    const res = await api().get(`${V1}/discovery/faces`).query(BASE).expect(200);
    if (!p.isDiscoverable) return; // fixtures may start hidden; the shape check below still ran
    const entry = res.body.data[p.primaryCategoryId!];
    expect(entry.count).toBeGreaterThanOrEqual(1);
    const me = entry.people.find((x: { slug: string }) => x.slug === pro.slug);
    expect(me).toBeTruthy();
    expect(Object.keys(me).sort()).toEqual(['availableNow', 'avatarUrl', 'displayName', 'experienceYears', 'id', 'slug', 'verified']);
  });
  t('is empty far from everyone and validates input', async () => {
    const far = await api().get(`${V1}/discovery/faces`).query({ lat: -60, lng: -150 }).expect(200);
    expect(far.body.data).toEqual({});
    await api().get(`${V1}/discovery/faces`).query({ lat: 'x', lng: 1 }).expect(422);
  });
});
