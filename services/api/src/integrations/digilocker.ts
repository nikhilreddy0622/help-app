import { env } from '../config/env';
import { logger } from '../lib/core';

/**
 * DigiLocker ID check through Cashfree Secure ID.
 * Docs: cashfree.com/docs/api-reference/vrs/v2/digilocker (create URL, status, Aadhaar document).
 * We keep only: passed or not, the last 4 Aadhaar digits (already masked by DigiLocker) and,
 * when the name does not match, the name on the ID for an admin to compare. No photo, address or date of birth.
 */

export type DigiStatus = 'PENDING' | 'AUTHENTICATED' | 'EXPIRED' | 'CONSENT_DENIED';
export type AadhaarResult = { ok: true; name: string; last4: string | null } | { ok: false; reason: string };

const isMock = () => env.DIGILOCKER === 'mock' && env.NODE_ENV !== 'production';

export function idCheckReady(): boolean {
  if (isMock()) return true;
  return env.DIGILOCKER === 'cashfree' && !!env.CASHFREE_CLIENT_ID && !!env.CASHFREE_CLIENT_SECRET;
}

/** Plain-language reasons the person sees when a check does not pass. */
export const ID_CHECK_REASONS: Record<string, string> = {
  EXPIRED: 'The DigiLocker link expired. Start again; it takes about 2 minutes.',
  CONSENT_DENIED: 'You chose not to share your Aadhaar from DigiLocker. Start again and tap Allow to verify.',
  AADHAAR_NOT_LINKED: 'Your DigiLocker account has no Aadhaar linked. Link it in the DigiLocker app, then start again.',
  FAILED: 'DigiLocker could not be reached. Try again in a few minutes.',
};

// ---------- name match ----------
const tokens = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z\s]/g, ' ').split(/\s+/).filter((t) => t.length >= 2);

/**
 * True when the profile name and the ID name share enough words. Order and initials are ignored
 * ("Ramesh K" matches "KOTHA RAMESH"). Needs 2 shared words when both names have 2 or more, else 1.
 */
export function namesMatch(profileName: string, idName: string): boolean {
  const a = new Set(tokens(profileName));
  const b = new Set(tokens(idName));
  if (!a.size || !b.size) return false;
  const shared = [...a].filter((t) => b.has(t)).length;
  return shared >= Math.min(2, a.size, b.size);
}

// ---------- Cashfree ----------
const base = () => (env.CASHFREE_ENV === 'production' ? 'https://api.cashfree.com/verification' : 'https://sandbox.cashfree.com/verification');

async function cf(path: string, init: { method: 'GET' | 'POST'; body?: unknown }): Promise<{ status: number; json: Record<string, unknown> }> {
  const res = await fetch(`${base()}${path}`, {
    method: init.method,
    headers: { 'content-type': 'application/json', 'x-client-id': env.CASHFREE_CLIENT_ID ?? '', 'x-client-secret': env.CASHFREE_CLIENT_SECRET ?? '' },
    body: init.body ? JSON.stringify(init.body) : undefined,
    signal: AbortSignal.timeout(10_000),
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) logger.warn({ status: res.status, code: json.code, type: json.type }, 'cashfree digilocker call failed');
  return { status: res.status, json };
}

// ---------- mock (local testing only) ----------
const mock = new Map<string, { name: string; status: DigiStatus }>();
export const mockDigilocker = {
  get: (ref: string) => mock.get(ref),
  decide(ref: string, allow: boolean) { const m = mock.get(ref); if (m) m.status = allow ? 'AUTHENTICATED' : 'CONSENT_DENIED'; },
  enabled: isMock,
};

/** Creates the consent link. redirectUrl gets the person back to us after DigiLocker. */
export async function startDigilocker(ref: string, redirectUrl: string, opts: { apiBase: string; mockName: string }): Promise<{ url: string }> {
  if (isMock()) {
    mock.set(ref, { name: opts.mockName, status: 'PENDING' });
    return { url: `${opts.apiBase}/providers/id-check/mock?ref=${encodeURIComponent(ref)}` };
  }
  const { status, json } = await cf('/digilocker', {
    method: 'POST',
    body: { verification_id: ref, document_requested: ['AADHAAR'], redirect_url: redirectUrl, user_flow: 'signup', purpose: 'Verify identity on help' },
  });
  if (status >= 300 || typeof json.url !== 'string') throw new Error(`digilocker start failed (${status})`);
  return { url: json.url };
}

export async function digilockerStatus(ref: string): Promise<DigiStatus> {
  if (isMock()) return mock.get(ref)?.status ?? 'EXPIRED';
  const { status, json } = await cf(`/digilocker?verification_id=${encodeURIComponent(ref)}`, { method: 'GET' });
  if (status >= 300) throw new Error(`digilocker status failed (${status})`);
  const s = String(json.status ?? 'PENDING');
  return (['PENDING', 'AUTHENTICATED', 'EXPIRED', 'CONSENT_DENIED'].includes(s) ? s : 'PENDING') as DigiStatus;
}

/** Fetches the Aadhaar once (each call is billed). */
export async function digilockerAadhaar(ref: string): Promise<AadhaarResult> {
  if (isMock()) {
    const m = mock.get(ref);
    return m ? { ok: true, name: m.name.toUpperCase(), last4: '4321' } : { ok: false, reason: 'FAILED' };
  }
  const { status, json } = await cf(`/digilocker/document/AADHAAR?verification_id=${encodeURIComponent(ref)}`, { method: 'GET' });
  if (json.status === 'AADHAAR_NOT_LINKED') return { ok: false, reason: 'AADHAAR_NOT_LINKED' };
  if (status >= 300 || json.status !== 'SUCCESS' || typeof json.name !== 'string') {
    const code = String(json.code ?? '');
    if (code === 'url_expired' || code === 'session_expired') return { ok: false, reason: 'EXPIRED' };
    if (code === 'consent_not_granted') return { ok: false, reason: 'CONSENT_DENIED' };
    return { ok: false, reason: 'FAILED' };
  }
  const m = /(\d{4})$/.exec(String(json.uid ?? ''));
  return { ok: true, name: json.name, last4: m ? m[1]! : null };
}
