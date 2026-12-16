import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import { env } from '../config/env';
import { logger, prisma } from '../lib/core';

export interface PushPayload { title: string; body: string; data?: Record<string, unknown>; /** Android channel id */ channelId?: string }

let app: App | null | undefined;
function getApp(): App | null {
  if (app !== undefined) return app;
  if (!env.FCM_SERVICE_ACCOUNT_B64) return (app = null);
  try {
    const json = JSON.parse(Buffer.from(env.FCM_SERVICE_ACCOUNT_B64, 'base64').toString('utf8'));
    app = getApps()[0] ?? initializeApp({ credential: cert(json) });
  } catch (e) {
    logger.error({ err: e }, 'invalid FCM_SERVICE_ACCOUNT_B64');
    app = null;
  }
  return app;
}

/** Test hook: records push calls (NODE_ENV=test only). */
export const pushLog: { userId: string; payload: PushPayload }[] = [];

const isExpoToken = (t: string) => /^Expo(nent)?PushToken\[.+\]$/.test(t);

/**
 * Best-effort push to all of a user's devices; no-op when not configured. Removes dead tokens.
 * Android sends native FCM tokens (firebase-admin). The iOS app sends Expo push tokens, delivered
 * through Expo's push service, which uses the APNs key stored in EAS credentials.
 */
export async function sendPush(userId: string, p: PushPayload): Promise<void> {
  if (env.NODE_ENV === 'test') pushLog.push({ userId, payload: p });
  const tokens = await prisma.pushToken.findMany({ where: { userId }, select: { token: true } });
  if (!tokens.length) return;
  const data: Record<string, string> = {};
  for (const [k, v] of Object.entries(p.data ?? {})) if (v != null) data[k] = typeof v === 'string' ? v : JSON.stringify(v);
  const expo = tokens.map((t) => t.token).filter(isExpoToken);
  const fcm = tokens.map((t) => t.token).filter((t) => !isExpoToken(t));
  const dead: string[] = [];
  await Promise.all([
    fcm.length ? sendFcm(fcm, p, data, dead) : undefined,
    expo.length && env.NODE_ENV !== 'test' ? sendExpo(expo, p, data, dead) : undefined,
  ]);
  if (dead.length) await prisma.pushToken.deleteMany({ where: { token: { in: dead } } });
}

async function sendFcm(tokens: string[], p: PushPayload, data: Record<string, string>, dead: string[]) {
  const fb = getApp();
  if (!fb) return;
  const res = await getMessaging(fb).sendEachForMulticast({
    tokens,
    notification: { title: p.title, body: p.body },
    data,
    android: { priority: 'high', notification: { channelId: p.channelId ?? 'default' } },
  });
  res.responses.forEach((r, i) => {
    const code = r.error?.code;
    if (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token') dead.push(tokens[i]!);
  });
}

async function sendExpo(tokens: string[], p: PushPayload, data: Record<string, string>, dead: string[]) {
  try {
    const res = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json', ...(env.EXPO_ACCESS_TOKEN ? { authorization: `Bearer ${env.EXPO_ACCESS_TOKEN}` } : {}) },
      body: JSON.stringify(tokens.map((to) => ({ to, title: p.title, body: p.body, data, sound: 'default', priority: 'high' }))),
      signal: AbortSignal.timeout(10_000),
    });
    const json = (await res.json().catch(() => null)) as { data?: { status: string; details?: { error?: string } }[] } | null;
    json?.data?.forEach((t, i) => { if (t.status === 'error' && t.details?.error === 'DeviceNotRegistered') dead.push(tokens[i]!); });
    if (!res.ok) logger.warn({ status: res.status }, 'expo push failed');
  } catch (e) {
    logger.warn({ err: e }, 'expo push failed');
  }
}
