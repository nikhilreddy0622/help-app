import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// Turn WhatsApp alerts on for this file only, before the app reads its settings.
vi.hoisted(() => {
  process.env.WHATSAPP_ALERTS = 'msg91';
  process.env.MSG91_AUTH_KEY = 'test-key';
  process.env.MSG91_WA_NUMBER = '919000000001';
});

import { prisma } from '../src/lib/core';
import { cleanVar, sixHourBucket, wantsWhatsApp } from '../src/integrations/whatsapp';
import { whatsappTemplateBody } from '../src/modules/auth/otp-delivery';
import { V1, api, dbReady, loginPhone, makeProvider, reply, startChat } from './helpers';

const sent: { url: string; body: any }[] = [];
const realFetch = globalThis.fetch;
let ready = false;
beforeAll(async () => {
  ready = await dbReady();
  vi.stubGlobal('fetch', async (url: string | URL, init?: RequestInit) => {
    if (String(url).includes('msg91.com')) {
      sent.push({ url: String(url), body: JSON.parse(String(init?.body ?? '{}')) });
      return new Response(JSON.stringify({ status: 'success', hasError: false }), { status: 200 });
    }
    return realFetch(url, init);
  });
});
afterAll(() => vi.unstubAllGlobals());
const t = (name: string, fn: () => Promise<void>) => it(name, async (ctx) => (ready ? fn() : ctx.skip()));

/** Alerts are sent in the background; wait until the log shows them. */
async function logsFor(userId: string, expected: number) {
  for (let i = 0; i < 40; i++) {
    const rows = await prisma.whatsAppLog.findMany({ where: { userId } });
    if (rows.length >= expected) { await new Promise((r) => setTimeout(r, 100)); return prisma.whatsAppLog.findMany({ where: { userId } }); }
    await new Promise((r) => setTimeout(r, 50));
  }
  return prisma.whatsAppLog.findMany({ where: { userId } });
}

describe('WhatsApp alert rules', () => {
  it('only messages and payments can go on WhatsApp, on by default', () => {
    expect(wantsWhatsApp('MESSAGES', undefined)).toBe(true);
    expect(wantsWhatsApp('PAYMENTS', undefined)).toBe(true);
    expect(wantsWhatsApp('MESSAGES', false)).toBe(false);
    expect(wantsWhatsApp('PROMOTIONS', true)).toBe(false);
    expect(wantsWhatsApp('REVIEWS', undefined)).toBe(false);
  });
  it('cleans variables so Meta accepts them', () => {
    expect(cleanVar('Ramesh\nKumar   Plumber')).toBe('Ramesh Kumar Plumber');
    expect(cleanVar('x'.repeat(80)).length).toBe(60);
  });
  it('fills body variables in order, with no button for alerts', () => {
    const b = whatsappTemplateBody('+919876543210', { integratedNumber: '919000000001', templateName: 'help_new_reply', language: 'en' }, ['Ramesh K.']);
    expect(b.payload.template.to_and_components[0]!.components).toEqual({ body_1: { type: 'text', value: 'Ramesh K.' } });
  });
  it('groups time into 6-hour windows', () => {
    const d = new Date('2026-12-29T00:00:00Z');
    expect(sixHourBucket(d)).toBe(sixHourBucket(new Date(d.getTime() + 5 * 3_600_000)));
    expect(sixHourBucket(d)).not.toBe(sixHourBucket(new Date(d.getTime() + 6 * 3_600_000)));
  });
});

describe('WhatsApp alerts for chats', () => {
  t('a professional gets one enquiry alert per chat per 6 hours, the customer gets a reply alert', async () => {
    const pro = await makeProvider({ lat: 12.97, lng: 77.59, subscribed: true });
    const customer = await loginPhone();
    const { id: convoId } = await startChat(customer, pro);
    await api().post(`${V1}/conversations/${convoId}/messages`).set(customer.auth).send({ body: 'Also, are you free on Sunday?' });

    const proLogs = await logsFor(pro.userId, 1);
    expect(proLogs).toHaveLength(1);
    expect(proLogs[0]!.template).toBe('help_new_enquiry');
    expect(proLogs[0]!.status).toBe('SENT');

    await reply(pro, convoId);
    const customerLogs = await logsFor(customer.userId, 1);
    expect(customerLogs.map((l) => l.template)).toEqual(['help_new_reply']);

    const toCustomer = sent.find((s) => s.body.payload?.template?.name === 'help_new_reply');
    expect(toCustomer?.body.payload.template.to_and_components[0].to).toEqual([customer.phone.replace('+', '')]);
    // The alert names the professional, never shows a phone number.
    expect(JSON.stringify(toCustomer?.body.payload.template.to_and_components[0].components)).not.toMatch(/\d{10}/);
  });

  t('turning WhatsApp off for messages stops the alerts', async () => {
    const pro = await makeProvider({ lat: 12.97, lng: 77.59, subscribed: true });
    const prefs = (await api().get(`${V1}/notifications/preferences`).set(pro.auth).expect(200)).body.data;
    prefs.channels.MESSAGES.whatsapp = false;
    await api().put(`${V1}/notifications/preferences`).set(pro.auth).send(prefs).expect(200);
    const customer = await loginPhone();
    await startChat(customer, pro);
    await new Promise((r) => setTimeout(r, 400));
    expect(await prisma.whatsAppLog.count({ where: { userId: pro.userId } })).toBe(0);
  });
});

describe('help card reminders', () => {
  t('people without a profile get a WhatsApp reminder on day 1, once, and never after publishing', async () => {
    const { profileReminders } = await import('../src/jobs/index');
    const now = new Date();
    const fresh = await loginPhone();
    await prisma.user.update({ where: { id: fresh.userId }, data: { createdAt: new Date(now.getTime() - 30 * 3_600_000) } });
    const pro = await makeProvider({ lat: 12.97, lng: 77.59, subscribed: true });
    await prisma.user.update({ where: { id: pro.userId }, data: { createdAt: new Date(now.getTime() - 30 * 3_600_000) } });

    await profileReminders(now);
    const logs = await logsFor(fresh.userId, 1);
    expect(logs.map((l) => l.template)).toEqual(['help_finish_profile']);
    const msg = sent.find((s) => s.body.payload?.template?.name === 'help_finish_profile' && s.body.payload.template.to_and_components[0].to[0] === fresh.phone.replace('+', ''));
    expect(msg?.body.payload.template.to_and_components[0].components.button_1.value).toBe('pro/onboarding?src=wa');
    expect(await prisma.notification.count({ where: { userId: fresh.userId, type: 'FINISH_PROFILE' } })).toBe(1);

    // Same day again (e.g. a restart): nothing new.
    await profileReminders(now);
    await new Promise((r) => setTimeout(r, 300));
    expect(await prisma.notification.count({ where: { userId: fresh.userId, type: 'FINISH_PROFILE' } })).toBe(1);
    expect(await prisma.whatsAppLog.count({ where: { userId: fresh.userId } })).toBe(1);

    // A published professional is never reminded.
    expect(await prisma.notification.count({ where: { userId: pro.userId, type: 'FINISH_PROFILE' } })).toBe(0);
  });
});
