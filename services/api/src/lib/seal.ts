import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';
import { env } from '../config/env';

export const SEALED = 'enc1:';
const derive = (secret: string) => Buffer.from(hkdfSync('sha256', secret, 'help', 'field-encryption-v1', 32));
/** First key encrypts; all keys can decrypt, so DATA_ENCRYPTION_KEY can be added later without losing older values. */
const keys = [env.DATA_ENCRYPTION_KEY, env.JWT_REFRESH_SECRET].filter((k): k is string => !!k).map(derive);

/** Encrypts a private field for storage (AES-256-GCM). */
export function seal(plain: string): string {
  if (plain.startsWith(SEALED)) return plain;
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', keys[0]!, iv);
  const body = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return SEALED + Buffer.concat([iv, c.getAuthTag(), body]).toString('base64url');
}

/** Decrypts a stored field. Values saved before encryption are returned as they are; an unreadable one is null. */
export function open(stored: string | null): string | null {
  if (!stored?.startsWith(SEALED)) return stored;
  const raw = Buffer.from(stored.slice(SEALED.length), 'base64url');
  for (const key of keys) {
    try {
      const d = createDecipheriv('aes-256-gcm', key, raw.subarray(0, 12), { authTagLength: 16 });
      d.setAuthTag(raw.subarray(12, 28));
      return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8');
    } catch { /* try the next key */ }
  }
  return null;
}
