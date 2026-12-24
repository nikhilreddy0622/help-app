import { randomInt } from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { Request } from 'express';
import type { AdminUser, Prisma } from '@prisma/client';
import { queueEmail } from '../../integrations/email';
import { logger, prisma, safeEqual, sha256 } from '../../lib/core';
import { AppError, unauthorized } from '../../lib/http';
import { signAdminAccess } from '../auth/tokens';

export const PASSWORD_COST = 12;
export const hashPassword = (pw: string) => bcrypt.hash(pw, PASSWORD_COST);
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', PASSWORD_COST);

const MAX_FAILED = 8;
const LOCK_MS = 15 * 60_000;
export const ADMIN_SESSION_MS = 8 * 3_600_000;
const CODE_TTL_MS = 5 * 60_000;
const CODE_MAX_ATTEMPTS = 5;
const CODES_PER_HOUR = 6;

/** Security events about an admin account, in the same activity log as everything else staff do. */
export const adminEvent = (adminId: string, action: string, ip: string | undefined, after?: Prisma.InputJsonValue) =>
  prisma.auditLog.create({ data: { adminId, action, targetType: 'AdminUser', targetId: adminId, ip, after } });

/** Same words for a wrong email, a wrong password, a disabled and a locked account, so none can be told apart. */
const refused = () => unauthorized('Wrong email or password. After several wrong tries, sign-in is paused for 15 minutes.');

/** Checks the password with a per-account lockout. */
export async function checkAdminPassword(email: string, password: string, ip: string | undefined): Promise<AdminUser> {
  const admin = await prisma.adminUser.findUnique({ where: { email: email.toLowerCase() } });
  const valid = await bcrypt.compare(password, admin?.passwordHash ?? DUMMY_HASH);
  if (!admin?.isActive) throw refused();
  const now = new Date();
  if (admin.lockedUntil && admin.lockedUntil > now) throw refused();
  if (!valid) {
    const { failedLogins } = await prisma.adminUser.update({ where: { id: admin.id }, data: { failedLogins: { increment: 1 } }, select: { failedLogins: true } });
    if (failedLogins >= MAX_FAILED) {
      await prisma.adminUser.update({ where: { id: admin.id }, data: { failedLogins: 0, lockedUntil: new Date(now.getTime() + LOCK_MS) } });
      logger.warn({ adminId: admin.id, ip }, 'admin account locked after repeated wrong passwords');
      await adminEvent(admin.id, 'ADMIN_LOCKED', ip, { minutes: LOCK_MS / 60_000 });
    }
    throw refused();
  }
  const weak = bcrypt.getRounds(admin.passwordHash) < PASSWORD_COST;
  return prisma.adminUser.update({
    where: { id: admin.id },
    data: { failedLogins: 0, lockedUntil: null, ...(weak ? { passwordHash: await hashPassword(password) } : {}) },
  });
}

/** Creates a session that sign-out can end on the server. */
export async function openAdminSession(admin: AdminUser, req: Request) {
  const s = await prisma.adminSession.create({ data: { adminId: admin.id, ip: req.ip, userAgent: req.get('user-agent')?.slice(0, 255), expiresAt: new Date(Date.now() + ADMIN_SESSION_MS) } });
  await prisma.adminUser.update({ where: { id: admin.id }, data: { lastLoginAt: new Date() } });
  await adminEvent(admin.id, 'ADMIN_SIGN_IN', req.ip);
  return signAdminAccess(admin.id, admin.role, s.id, admin.passwordChangedAt?.getTime() ?? 0);
}

export const endAdminSessions = (adminId: string) =>
  prisma.adminSession.updateMany({ where: { adminId, revokedAt: null }, data: { revokedAt: new Date() } });

export type CodePurpose = 'LOGIN' | 'TWO_FACTOR_ON';

/** Emails a 6-digit code and returns its id. Only the hash is stored. */
export async function sendAdminCode(admin: Pick<AdminUser, 'id' | 'email' | 'name'>, purpose: CodePurpose): Promise<string> {
  const recent = await prisma.adminCode.count({ where: { adminId: admin.id, createdAt: { gte: new Date(Date.now() - 3_600_000) } } });
  if (recent >= CODES_PER_HOUR) throw new AppError(429, 'OTP_LIMIT', 'Too many codes requested. Try again in an hour.');
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const row = await prisma.adminCode.create({ data: { adminId: admin.id, purpose, codeHash: '', expiresAt: new Date(Date.now() + CODE_TTL_MS) } });
  await prisma.adminCode.update({ where: { id: row.id }, data: { codeHash: sha256(`${row.id}:${code}`) } });
  await queueEmail({ to: admin.email, template: 'otp-code', dedupeKey: `admin-code:${row.id}`, vars: { code, name: admin.name } });
  return row.id;
}

/** Uses up a code. Every try is counted before it is compared, so parallel guesses cannot get extra tries. */
export async function consumeAdminCode(id: string, code: string, purpose: CodePurpose, adminId?: string): Promise<AdminUser> {
  const { count } = await prisma.adminCode.updateMany({
    where: { id, purpose, consumedAt: null, expiresAt: { gt: new Date() }, attempts: { lt: CODE_MAX_ATTEMPTS }, ...(adminId ? { adminId } : {}) },
    data: { attempts: { increment: 1 } },
  });
  if (!count) throw new AppError(400, 'OTP_EXPIRED', 'This code has expired. Start again to get a new one.');
  const row = await prisma.adminCode.findUniqueOrThrow({ where: { id }, include: { admin: true } });
  if (!row.codeHash || !safeEqual(row.codeHash, sha256(`${id}:${code}`))) {
    if (row.attempts >= CODE_MAX_ATTEMPTS) {
      logger.warn({ adminId: row.adminId }, 'admin code locked after repeated wrong tries');
      await adminEvent(row.adminId, 'ADMIN_CODE_LOCKED', undefined);
    }
    throw new AppError(400, 'OTP_INVALID', 'Incorrect code');
  }
  const used = await prisma.adminCode.updateMany({ where: { id, consumedAt: null }, data: { consumedAt: new Date() } });
  if (!used.count || !row.admin.isActive) throw new AppError(400, 'OTP_INVALID', 'Incorrect code');
  return row.admin;
}
