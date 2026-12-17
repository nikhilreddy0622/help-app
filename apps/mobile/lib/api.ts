import * as NativeSecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { createApiClient, ApiError } from '@help/api-client';
import type { AuthTokens } from '@help/types';
import { setServerReachable } from './netStatus';

// The phone keeps values in the secure keystore. The browser preview has no keystore, so it uses localStorage
// (preview only: the Play Store build never runs this branch).
const webStore = {
  getItemAsync: async (k: string) => globalThis.localStorage?.getItem(k) ?? null,
  setItemAsync: async (k: string, v: string) => { globalThis.localStorage?.setItem(k, v); },
  deleteItemAsync: async (k: string) => { globalThis.localStorage?.removeItem(k); },
};
const SecureStore = Platform.OS === 'web' ? webStore : NativeSecureStore;

const KEY = 'help.tokens';
let cache: AuthTokens | null | undefined;
let signedOutHandler: (() => void) | undefined;

export const onSignedOut = (fn: () => void) => { signedOutHandler = fn; };

export const tokenStore = {
  async get(): Promise<AuthTokens | null> {
    if (cache !== undefined) return cache;
    try {
      const raw = await SecureStore.getItemAsync(KEY);
      cache = raw ? (JSON.parse(raw) as AuthTokens) : null;
    } catch { cache = null; }
    return cache;
  },
  async set(t: AuthTokens | null): Promise<void> {
    cache = t;
    try {
      if (t) await SecureStore.setItemAsync(KEY, JSON.stringify(t));
      else await SecureStore.deleteItemAsync(KEY);
    } catch { /* storage unavailable */ }
  },
};

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:4000/api/v1';

export const api = createApiClient({
  baseUrl: API_URL, tokens: tokenStore, timeoutMs: 20_000,
  onSignedOut: () => signedOutHandler?.(),
  onReachability: setServerReachable,
  onWrite: (method, path) => writeHandler?.(method, path),
});
let writeHandler: ((method: string, path: string) => void) | null = null;
/** Registered by the query layer: refresh cached data affected by a successful change. */
export function setWriteHandler(f: (method: string, path: string) => void) { writeHandler = f; }
/** Root health URL (outside /api/v1), used to re-check the connection. */
export const HEALTH_URL = API_URL.replace(/\/api\/v1\/?$/, '') + '/health';

export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    const friendly: Record<string, string> = {
      LINK_REQUIRED: 'An account with this email already exists. Sign in with your phone or email code first, then link Google from Settings, Linked accounts.',
      IDENTITY_TAKEN: 'This phone, email or Google account already belongs to another help account.',
      OTP_INVALID: 'That code is not correct. Check it and try again.',
      OTP_EXPIRED: 'That code has expired. Request a new one.',
      OTP_LOCKED: 'Too many wrong attempts. Request a new code.',
      OTP_LIMIT: 'Too many codes requested. Please try again in an hour.',
      OTP_COOLDOWN: 'Please wait a moment before requesting another code.',
    };
    if (friendly[e.code]) return friendly[e.code]!;
  }
  if (e instanceof ApiError) {
    if (e.status === 0 || e.code === 'NETWORK') return NETWORK_TEXT;
    if (e.status >= 500) return SERVER_TEXT;
    if (e.status === 401) return 'Please sign in again to continue.';
    return looksTechnical(e.message) ? GENERIC_TEXT : e.message;
  }
  if (e instanceof TypeError && /network|fetch/i.test(e.message)) return NETWORK_TEXT;
  // Our own thrown messages (uploads, pickers) are written for people; anything that smells like code is not shown.
  if (e instanceof Error && !(e instanceof TypeError) && !looksTechnical(e.message)) return e.message;
  return GENERIC_TEXT;
}

export const NETWORK_TEXT = "We can't reach help right now. Check your internet and try again.";
const SERVER_TEXT = 'Something went wrong on our side. Please try again in a moment.';
const GENERIC_TEXT = 'Something went wrong. Please try again.';
/** Text that is meant for developers, not people: stack traces, code words, URLs, JSON. */
function looksTechnical(m: string | undefined): boolean {
  if (!m || m.length > 220) return true;
  return /\b(?:[A-Z][a-z]+)?Error\b|is not a function|\bundefined\b|\bnull\b|\bNaN\b|\bat \w+ \(|https?:\/\/|[{}[\]<>]|=>|prisma|ECONN|ETIMEDOUT|status code|JSON|_[a-zA-Z]+\./.test(m);
}

export async function kv(key: string): Promise<string | null> {
  try { return await SecureStore.getItemAsync(key); } catch { return null; }
}
export async function setKv(key: string, v: string | null): Promise<void> {
  try { if (v === null) await SecureStore.deleteItemAsync(key); else await SecureStore.setItemAsync(key, v); } catch { /* ignore */ }
}
export { ApiError };
export { isNetworkError } from '@help/api-client';
