/**
 * Imports the owner's business sectors and categories (infrastructure/database/sectors.json, 2026-12-16):
 * 20 sectors become top-level groups, their categories become children. Idempotent (keyed by catalogId SEC-xx / SEC-xx-yy).
 * Every earlier service (catalog.json, SVC-xxxx) is mapped onto a new category (sectors-legacy.json): its professionals,
 * offerings, jobs and live requests move across, and its name becomes a search word. Everything not in the new set is hidden
 * (isActive=false), never deleted, so old links and history keep working.
 * Usage: pnpm --filter @help/api exec tsx --env-file-if-exists=.env src/scripts/import-sectors.ts [--dry]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { slugify } from '@help/domain';
import { prisma } from '../lib/core';

interface Cat { id: string; name: string; keywords: string[] }
interface Sector { id: string; name: string; docName: string; icon: string; categories: Cat[] }

const here = path.dirname(fileURLToPath(import.meta.url));
const db = path.resolve(here, '../../../../infrastructure/database');
const sectors: Sector[] = JSON.parse(fs.readFileSync(path.join(db, 'sectors.json'), 'utf8'));
const legacy: Record<string, string> = JSON.parse(fs.readFileSync(path.join(db, 'sectors-legacy.json'), 'utf8'));
const dry = process.argv.includes('--dry');

async function freeSlug(base: string, alt: string, catalogId: string): Promise<string> {
  for (const s of [base, alt, `${alt}-${catalogId.toLowerCase()}`]) {
    const c = await prisma.category.findUnique({ where: { slug: s }, select: { catalogId: true } });
    if (!c || c.catalogId === catalogId) return s;
  }
  throw new Error(`No free slug for ${catalogId}`);
}

async function upsert(catalogId: string, slugBase: string, slugAlt: string, data: { name: string; icon: string | null; parentId: string | null; keywords: string[]; sortOrder: number; supportsLiveRequest?: boolean }) {
  const existing = await prisma.category.findUnique({ where: { catalogId }, select: { id: true } });
  const full = { ...data, subgroup: null, isActive: true };
  if (existing) return prisma.category.update({ where: { id: existing.id }, data: full });
  // Reuse an old non-catalog group with the same slug (e.g. "transportation") rather than clash with it.
  const clash = await prisma.category.findUnique({ where: { slug: slugBase }, select: { id: true, catalogId: true, parentId: true } });
  if (clash && !clash.catalogId && (clash.parentId === null) === (data.parentId === null)) return prisma.category.update({ where: { id: clash.id }, data: { ...full, catalogId } });
  return prisma.category.create({ data: { ...full, catalogId, slug: await freeSlug(slugBase, slugAlt, catalogId) } });
}

async function main() {
  const total = sectors.reduce((n, s) => n + s.categories.length, 0);
  if (dry) { console.log(JSON.stringify({ dry, sectors: sectors.length, categories: total, mapped: Object.keys(legacy).length })); return; }

  const seedSlugs = Object.keys(legacy).filter((k) => k.startsWith('seed:')).map((k) => k.slice(5));
  const found = await prisma.category.findMany({
    where: { OR: [{ catalogId: { in: Object.keys(legacy) } }, { slug: { in: seedSlugs }, catalogId: null }] },
    select: { id: true, catalogId: true, slug: true, supportsLiveRequest: true },
  });
  const oldRows = found.map((r) => ({ ...r, key: r.catalogId ?? `seed:${r.slug}` }));
  const live = new Set(oldRows.filter((r) => r.supportsLiveRequest).map((r) => legacy[r.key]));

  const keep = new Set<string>();
  const newId = new Map<string, string>();
  for (const [si, s] of sectors.entries()) {
    const g = await upsert(s.id, slugify(s.name), slugify(s.name, 'sector'), { name: s.name, icon: s.icon, parentId: null, keywords: [s.docName.toLowerCase()], sortOrder: si * 100 });
    keep.add(g.id);
    for (const [ci, c] of s.categories.entries()) {
      const row = await upsert(c.id, slugify(c.name), slugify(c.name, s.name), {
        name: c.name, icon: s.icon, parentId: g.id, keywords: c.keywords, sortOrder: si * 100 + ci + 1, supportsLiveRequest: live.has(c.id),
      });
      keep.add(row.id);
      newId.set(c.id, row.id);
    }
  }

  let moved = 0;
  for (const r of oldRows) {
    const to = newId.get(legacy[r.key] ?? '');
    if (!to || to === r.id) continue;
    const res = await prisma.$transaction([
      prisma.providerProfile.updateMany({ where: { primaryCategoryId: r.id }, data: { primaryCategoryId: to } }),
      prisma.serviceOffering.updateMany({ where: { categoryId: r.id }, data: { categoryId: to } }),
      prisma.jobPosting.updateMany({ where: { categoryId: r.id }, data: { categoryId: to } }),
      prisma.liveRequest.updateMany({ where: { categoryId: r.id }, data: { categoryId: to } }),
    ]);
    moved += res.reduce((n, x) => n + x.count, 0);
  }

  // Anyone still on a category outside the new set (pre-catalog seed slugs) moves to the closest new category by name.
  const stragglers = await prisma.providerProfile.findMany({ where: { primaryCategoryId: { notIn: [...keep] } }, select: { id: true, primaryCategory: { select: { catalogId: true, slug: true } } } });
  const fallback = newId.get('SEC-07-12')!; // Domestic Help, Caretaking & Home Maintenance
  for (const p of stragglers) {
    const key = p.primaryCategory?.catalogId ?? `seed:${p.primaryCategory?.slug ?? ''}`;
    const via = newId.get(legacy[key] ?? '');
    await prisma.providerProfile.update({ where: { id: p.id }, data: { primaryCategoryId: via ?? fallback }, select: { id: true } });
    moved++;
  }

  const hidden = await prisma.category.updateMany({ where: { id: { notIn: [...keep] }, isActive: true }, data: { isActive: false } });
  console.log(JSON.stringify({ sectors: sectors.length, categories: total, recordsMoved: moved, hiddenOld: hidden.count }));
}

main().then(() => prisma.$disconnect()).catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
