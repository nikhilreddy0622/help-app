import { SignJWT, importPKCS8 } from 'jose';
import { appleClientIds, env } from '../config/env';
import { logger } from '../lib/core';

const configured = () => !!(env.APPLE_TEAM_ID && env.APPLE_KEY_ID && env.APPLE_PRIVATE_KEY_B64 && appleClientIds[0]);

/** Client secret for Apple's REST API: an ES256 JWT signed with the Sign in with Apple key. */
async function clientSecret(): Promise<string> {
  const key = await importPKCS8(Buffer.from(env.APPLE_PRIVATE_KEY_B64!, 'base64').toString('utf8'), 'ES256');
  return new SignJWT({})
    .setProtectedHeader({ alg: 'ES256', kid: env.APPLE_KEY_ID! })
    .setIssuer(env.APPLE_TEAM_ID!)
    .setSubject(appleClientIds[0]!)
    .setAudience('https://appleid.apple.com')
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(key);
}

async function post(path: string, form: Record<string, string>) {
  return fetch(`https://appleid.apple.com${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(form).toString(),
    signal: AbortSignal.timeout(10_000),
  });
}

/** Exchanges the one-time authorization code for a refresh token. Null when not configured or on failure. */
export async function appleRefreshTokenFor(code: string | undefined): Promise<string | null> {
  if (!code || !configured()) return null;
  try {
    const res = await post('/auth/token', { client_id: appleClientIds[0]!, client_secret: await clientSecret(), code, grant_type: 'authorization_code' });
    const json = (await res.json().catch(() => null)) as { refresh_token?: string } | null;
    if (!res.ok || !json?.refresh_token) { logger.warn({ status: res.status }, 'apple token exchange failed'); return null; }
    return json.refresh_token;
  } catch (e) {
    logger.warn({ err: e }, 'apple token exchange failed');
    return null;
  }
}

/** Revokes Apple sign-in for this app (required by Apple when an account is deleted). Best effort. */
export async function revokeAppleToken(refreshToken: string): Promise<void> {
  if (!configured()) return;
  try {
    const res = await post('/auth/revoke', { client_id: appleClientIds[0]!, client_secret: await clientSecret(), token: refreshToken, token_type_hint: 'refresh_token' });
    if (!res.ok) logger.warn({ status: res.status }, 'apple revoke failed');
  } catch (e) {
    logger.warn({ err: e }, 'apple revoke failed');
  }
}
