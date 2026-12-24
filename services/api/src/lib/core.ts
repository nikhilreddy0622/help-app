import { createHash, randomBytes, timingSafeEqual, createHmac } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import pino from 'pino';
import { env, isProd } from '../config/env';

/** Never written to the logs, at the top level or one level down. */
export const LOG_REDACT = [
  'req.headers.authorization', 'req.headers.cookie',
  ...['password', 'newPassword', 'currentPassword', 'accessToken', 'refreshToken', 'idToken', 'identityToken', 'token', 'code', 'aadhaar', 'phone', 'email', 'to'].flatMap((k) => [k, `*.${k}`]),
];

export const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : isProd ? 'info' : 'debug',
  redact: LOG_REDACT,
  ...(isProd ? {} : { transport: { target: 'pino-pretty', options: { singleLine: true } } }),
});

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
export const prisma = globalForPrisma.prisma ?? new PrismaClient();
if (!isProd) globalForPrisma.prisma = prisma;

export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
export const randomToken = (bytes = 32) => randomBytes(bytes).toString('base64url');

export function hmacSha256Hex(secret: string, data: string | Buffer): string {
  return createHmac('sha256', secret).update(data).digest('hex');
}

/** Constant-time string comparison. */
export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}
