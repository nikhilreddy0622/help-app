import bcrypt from 'bcryptjs';
import { endAdminSessions, hashPassword } from './auth';
import type { Logger } from 'pino';
import { prisma } from '../../lib/core';

/**
 * Super admin from ADMIN_EMAIL / ADMIN_PASSWORD (set on Render). Runs at every start, so the login always works:
 * creates the account if missing and keeps its password in step with the env value. Unset = nothing happens.
 * More admins are added from the admin page (Admins), each with their own login.
 */
export async function ensureEnvAdmin(log: Logger) {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) return;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { log.warn('ADMIN_EMAIL is not an email address (like you@gmail.com); admin login not set up'); return; }
  if (password.length < 10) { log.warn('ADMIN_PASSWORD is shorter than 10 characters; admin login not set up'); return; }
  const a = await prisma.adminUser.findUnique({ where: { email } });
  if (a && a.isActive && a.role === 'SUPER_ADMIN' && (await bcrypt.compare(password, a.passwordHash))) return;
  const passwordHash = await hashPassword(password);
  await prisma.adminUser.upsert({
    where: { email },
    create: { email, name: 'Super Admin', role: 'SUPER_ADMIN', passwordHash },
    update: { passwordHash, role: 'SUPER_ADMIN', isActive: true, passwordChangedAt: new Date(), failedLogins: 0, lockedUntil: null },
  });
  if (a) await endAdminSessions(a.id);
  log.info('Super admin from ADMIN_EMAIL is ready');
}
