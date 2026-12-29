import type { NotificationCategory } from '@prisma/client';
import { Prisma } from '@prisma/client';
import { env } from '../config/env';
import { logger, prisma } from '../lib/core';
import { msg91Accepted, whatsappTemplateBody } from '../modules/auth/otp-delivery';

/**
 * WhatsApp alerts. Each one points back to the app: no chat links, no phone numbers.
 * Every template must be approved by Meta (category: Utility) with exactly this text.
 */
export const WHATSAPP_ALERTS = {
  new_enquiry: {
    template: 'help_new_enquiry',
    text: 'You have a new enquiry from {{1}} on help. Open the help app to reply.',
  },
  new_reply: {
    template: 'help_new_reply',
    text: '{{1}} replied to your message on help. Open the help app to read it.',
  },
  plan_update: {
    template: 'help_plan_update',
    text: 'Update on your help plan: {{1}}. Open the help app for details.',
  },
  /** For people who signed up but have no finished profile. The button opens the profile form. */
  finish_profile: {
    template: 'help_finish_profile',
    text: 'Hi {{1}}, your help card is waiting. Add your work, a photo and your area so people near you can find you and recognise your work. It takes about 5 minutes.',
    button: { label: 'Create my help card', url: 'https://www.helpbharath.com/{{1}}', value: 'pro/onboarding?src=wa' },
  },
} as const;
export type WhatsAppAlert = keyof typeof WHATSAPP_ALERTS;

/** Categories that can go on WhatsApp, and whether they are on by default. Everything else stays push/email only. */
export const WHATSAPP_CATEGORIES: Partial<Record<NotificationCategory, boolean>> = { MESSAGES: true, PAYMENTS: true, ACCOUNT: true };

export const whatsappAlertsReady = () =>
  env.WHATSAPP_ALERTS === 'msg91' && !!env.MSG91_AUTH_KEY && !!env.MSG91_WA_NUMBER;

/** A user's WhatsApp choice for a category: their saved switch, else the default. */
export function wantsWhatsApp(category: NotificationCategory, saved: boolean | undefined): boolean {
  const allowed = WHATSAPP_CATEGORIES[category];
  if (allowed === undefined) return false;
  return saved ?? allowed;
}

/** Keeps a variable short and on one line (Meta rejects newlines, tabs and 4+ spaces in variables). */
export const cleanVar = (v: string, max = 60) => {
  const s = v.replace(/[\n\t]+/g, ' ').replace(/ {2,}/g, ' ').trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
};

/**
 * Sends one alert to a user's verified phone. Never throws. The dedupeKey makes
 * repeats a no-op, so callers can use a time bucket to limit how often it fires.
 */
export async function sendWhatsAppAlert(userId: string, alert: WhatsAppAlert, vars: string[], dedupeKey: string): Promise<'sent' | 'skipped' | 'failed'> {
  if (!whatsappAlertsReady()) return 'skipped';
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { phone: true, phoneVerified: true, deletedAt: true } });
  if (!user?.phone || !user.phoneVerified || user.deletedAt) return 'skipped';
  const def = WHATSAPP_ALERTS[alert];
  const { template } = def;
  const button = 'button' in def ? def.button.value : undefined;
  let logId: string;
  try {
    logId = (await prisma.whatsAppLog.create({ data: { dedupeKey, userId, template } })).id;
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') return 'skipped';
    logger.warn({ err: e }, 'whatsapp log failed');
    return 'failed';
  }
  try {
    const res = await fetch('https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/', {
      method: 'POST',
      headers: { authkey: env.MSG91_AUTH_KEY!, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(whatsappTemplateBody(user.phone, {
        integratedNumber: env.MSG91_WA_NUMBER!, templateName: template, language: env.MSG91_WA_LANG, namespace: env.MSG91_WA_NAMESPACE,
      }, vars.map((v) => cleanVar(v)), button)),
      signal: AbortSignal.timeout(8_000),
    });
    const json = await res.json().catch(() => null);
    if (!msg91Accepted(res.ok, json)) throw new Error(`rejected (${res.status})`);
    await prisma.whatsAppLog.update({ where: { id: logId }, data: { status: 'SENT', sentAt: new Date() } });
    return 'sent';
  } catch (e) {
    const msg = (e as Error).message.slice(0, 200);
    await prisma.whatsAppLog.update({ where: { id: logId }, data: { status: 'FAILED', lastError: msg } }).catch(() => undefined);
    logger.warn({ err: msg, alert }, 'whatsapp alert failed');
    return 'failed';
  }
}

/** Six-hour window, so a busy chat sends at most one WhatsApp alert per window. */
export const sixHourBucket = (d = new Date()) => Math.floor(d.getTime() / (6 * 3_600_000));
