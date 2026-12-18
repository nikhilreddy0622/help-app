import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { SectorRequestSchema } from '@help/validation';
import { env } from '../../config/env';
import { prisma } from '../../lib/core';
import { ah, badRequest, conflict, created, ok, parse } from '../../lib/http';
import { requireUser } from '../../middleware/auth';

/** "My work is not listed": people ask the team to add a sector/category (owner 2026-12-18). */
export const sectorRequestsRouter = Router();
sectorRequestsRouter.use(requireUser);

const limiter = rateLimit({ windowMs: 24 * 3600_000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false, skip: () => env.NODE_ENV === 'test' });

const row = (r: { id: string; name: string; status: string; createdAt: Date; adminNote: string | null }) =>
  ({ id: r.id, name: r.name, status: r.status, adminNote: r.adminNote, createdAt: r.createdAt.toISOString() });

sectorRequestsRouter.post('/', limiter, ah(async (req, res) => {
  const b = parse(SectorRequestSchema, req.body);
  const userId = req.user!.id;
  if (b.parentId && !(await prisma.category.findUnique({ where: { id: b.parentId }, select: { id: true } }))) throw badRequest('Unknown category');
  const exists = await prisma.category.findFirst({ where: { isActive: true, name: { equals: b.name, mode: 'insensitive' } }, select: { name: true } });
  if (exists) throw conflict(`"${exists.name}" is already listed. Search for it.`, 'ALREADY_LISTED');
  const dup = await prisma.sectorRequest.findFirst({ where: { userId, status: 'OPEN', name: { equals: b.name, mode: 'insensitive' } }, select: { id: true } });
  if (dup) throw conflict('You already asked for this. We will let you know.', 'ALREADY_REQUESTED');
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { city: true } });
  const r = await prisma.sectorRequest.create({ data: { userId, name: b.name, parentId: b.parentId ?? null, note: b.note || null, city: u?.city ?? null } });
  created(res, row(r));
}));

sectorRequestsRouter.get('/mine', ah(async (req, res) => {
  const rows = await prisma.sectorRequest.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: 'desc' }, take: 20 });
  ok(res, rows.map(row));
}));
