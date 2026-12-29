import { randomBytes } from 'node:crypto';
import { prisma, logger } from '../../lib/core';
import { AppError, conflict, notFound } from '../../lib/http';
import { ID_CHECK_REASONS, digilockerAadhaar, digilockerStatus, idCheckReady, namesMatch, startDigilocker } from '../../integrations/digilocker';
import { recompute } from './service';

/** Cost guard: each start is a billed DigiLocker session. */
export const ID_CHECK_DAILY_LIMIT = 5;

export type IdCheckState = {
  available: boolean;
  identity: 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';
  last: { ref: string; status: string; reason: string | null; at: string } | null;
};

async function identityState(providerId: string, verified: boolean): Promise<IdCheckState['identity']> {
  if (verified) return 'APPROVED';
  const v = await prisma.verification.findFirst({ where: { providerId, type: 'IDENTITY' }, orderBy: { createdAt: 'desc' }, select: { status: true } });
  return v?.status ?? 'NONE';
}

export async function idCheckState(provider: { id: string; identityVerified: boolean }): Promise<IdCheckState> {
  const last = await prisma.idCheck.findFirst({ where: { providerId: provider.id }, orderBy: { createdAt: 'desc' } });
  return {
    available: idCheckReady(),
    identity: await identityState(provider.id, provider.identityVerified),
    last: last ? { ref: last.ref, status: last.status, reason: last.reason, at: last.createdAt.toISOString() } : null,
  };
}

export async function startIdCheck(provider: { id: string; identityVerified: boolean; displayName: string }, apiBase: string) {
  if (!idCheckReady()) throw new AppError(503, 'ID_CHECK_OFF', 'ID check with DigiLocker is not available yet');
  if (provider.identityVerified) throw conflict('Your ID is already verified', 'ALREADY_VERIFIED');
  const since = new Date(Date.now() - 24 * 3600_000);
  if ((await prisma.idCheck.count({ where: { providerId: provider.id, createdAt: { gte: since } } })) >= ID_CHECK_DAILY_LIMIT) {
    throw new AppError(429, 'ID_CHECK_LIMIT', 'Too many attempts today. Try again tomorrow, or upload an ID document instead.');
  }
  const ref = `hc_${randomBytes(9).toString('hex')}`;
  const redirect = `${apiBase}/providers/id-check/return?ref=${ref}`;
  const { url } = await startDigilocker(ref, redirect, { apiBase, mockName: provider.displayName });
  await prisma.idCheck.create({ data: { providerId: provider.id, ref } });
  return { ref, url };
}

const fail = async (id: string, reason: string) => {
  await prisma.idCheck.update({ where: { id }, data: { status: 'FAILED', reason, finishedAt: new Date() } });
  return { status: 'FAILED' as const, reason: ID_CHECK_REASONS[reason] ?? ID_CHECK_REASONS.FAILED! };
};

/**
 * Called when the person comes back from DigiLocker. Safe to call repeatedly: the Aadhaar is fetched
 * once (claimed by moving STARTED → CHECKING), later calls return the stored result.
 */
export async function finishIdCheck(provider: { id: string; displayName: string }, ref: string) {
  const c = await prisma.idCheck.findUnique({ where: { ref } });
  if (!c || c.providerId !== provider.id) throw notFound('ID check');
  if (c.status === 'VERIFIED') return { status: 'VERIFIED' as const };
  if (c.status === 'REVIEW') return { status: 'REVIEW' as const };
  if (c.status === 'FAILED') return { status: 'FAILED' as const, reason: ID_CHECK_REASONS[c.reason ?? 'FAILED'] ?? ID_CHECK_REASONS.FAILED! };
  if (c.status === 'CHECKING') return { status: 'STARTED' as const };

  let digi;
  try { digi = await digilockerStatus(ref); } catch (e) { logger.warn({ err: e }, 'digilocker status'); return { status: 'STARTED' as const }; }
  if (digi === 'PENDING') {
    // DigiLocker links last 10 minutes; after that treat it as expired.
    if (Date.now() - c.createdAt.getTime() > 11 * 60_000) return fail(c.id, 'EXPIRED');
    return { status: 'STARTED' as const };
  }
  if (digi === 'EXPIRED' || digi === 'CONSENT_DENIED') return fail(c.id, digi);

  const claimed = await prisma.idCheck.updateMany({ where: { id: c.id, status: 'STARTED' }, data: { status: 'CHECKING' } });
  if (!claimed.count) return { status: 'STARTED' as const };

  let doc;
  try { doc = await digilockerAadhaar(ref); } catch (e) { logger.warn({ err: e }, 'digilocker document'); doc = { ok: false as const, reason: 'FAILED' }; }
  if (!doc.ok) return fail(c.id, doc.reason);

  if (namesMatch(provider.displayName, doc.name)) {
    await prisma.$transaction(async (tx) => {
      await tx.verification.create({ data: { providerId: provider.id, type: 'IDENTITY', status: 'APPROVED', label: 'DigiLocker (Aadhaar)', reviewNote: 'Checked automatically with DigiLocker', reviewedAt: new Date() } });
      await tx.providerProfile.update({ where: { id: provider.id }, data: { identityVerified: true, ...(doc.last4 ? { aadhaarLast4: doc.last4 } : {}) } });
      await tx.idCheck.update({ where: { id: c.id }, data: { status: 'VERIFIED', finishedAt: new Date() } });
      await recompute(provider.id, tx);
    });
    return { status: 'VERIFIED' as const };
  }

  // Name differs: an admin compares. Only the ID name is kept, for that comparison.
  await prisma.$transaction(async (tx) => {
    const pending = await tx.verification.findFirst({ where: { providerId: provider.id, type: 'IDENTITY', status: 'PENDING' }, select: { id: true } });
    const label = `DigiLocker: name on Aadhaar is "${doc.name}"`.slice(0, 120);
    if (pending) await tx.verification.update({ where: { id: pending.id }, data: { label } });
    else await tx.verification.create({ data: { providerId: provider.id, type: 'IDENTITY', status: 'PENDING', label } });
    await tx.idCheck.update({ where: { id: c.id }, data: { status: 'REVIEW', reason: 'NAME_MISMATCH', finishedAt: new Date() } });
  });
  return { status: 'REVIEW' as const };
}

/** Page DigiLocker sends the person back to. It only points them back to the app; the app finishes the check. */
export function returnPage(ref: string): string {
  const deep = `help://id-check?ref=${encodeURIComponent(ref)}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Back to help</title><meta http-equiv="refresh" content="0;url=${deep}">
<style>body{font-family:system-ui,sans-serif;background:#F7F4EF;color:#1f2937;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0}
main{max-width:360px;padding:24px;text-align:center}a{display:inline-block;margin-top:16px;padding:12px 20px;border-radius:12px;background:#0f3d3e;color:#fff;text-decoration:none}</style></head>
<body><main><h1 style="font-size:20px;font-weight:500">DigiLocker step done</h1><p>Go back to the help app to see your result.</p><a href="${deep}">Open help</a></main></body></html>`;
}

/** Local fake DigiLocker consent page (DIGILOCKER=mock, never in production). */
export function mockPage(ref: string, apiBase: string): string {
  const go = (allow: boolean) => `${apiBase}/providers/id-check/mock/decide?ref=${encodeURIComponent(ref)}&allow=${allow ? 1 : 0}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Test DigiLocker</title>
<style>body{font-family:system-ui,sans-serif;margin:0;padding:24px;background:#eef2f7}main{max-width:380px;margin:auto;background:#fff;border-radius:16px;padding:24px}a{display:block;text-align:center;padding:12px;border-radius:10px;margin-top:12px;text-decoration:none}</style></head>
<body><main><p style="color:#b45309">Test mode: this is not the real DigiLocker</p><h1 style="font-size:20px;font-weight:500">Share your Aadhaar with help?</h1>
<a style="background:#1d4ed8;color:#fff" href="${go(true)}">Allow</a><a style="background:#f1f5f9;color:#111" href="${go(false)}">Deny</a></main></body></html>`;
}
