// Compares row counts of two databases, for checking a restore. Only reads. Usage (see docs/BACKUP_RESTORE.md):
//   ORIGINAL_URL=postgresql://... RESTORED_URL=postgresql://... node infrastructure/database/compare-row-counts.mjs
// Exits 1 when a table is missing or has fewer rows than allowed. ALLOWED_LOSS=20 accepts up to 20 fewer rows per
// table, for a restore point a little in the past.
import { PrismaClient } from '@prisma/client';

const { ORIGINAL_URL, RESTORED_URL } = process.env;
if (!ORIGINAL_URL || !RESTORED_URL) { console.error('Set ORIGINAL_URL and RESTORED_URL.'); process.exit(2); }
if (ORIGINAL_URL === RESTORED_URL) { console.error('Both addresses are the same database.'); process.exit(2); }
const allowed = Number(process.env.ALLOWED_LOSS ?? 0);

async function counts(url) {
  const db = new PrismaClient({ datasources: { db: { url } } });
  try {
    const tables = await db.$queryRaw`SELECT table_name AS name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name <> 'spatial_ref_sys' ORDER BY 1`;
    const out = new Map();
    for (const { name } of tables) {
      const [r] = await db.$queryRawUnsafe(`SELECT count(*) AS n FROM "${name.replaceAll('"', '""')}"`);
      out.set(name, Number(r.n));
    }
    return out;
  } finally {
    await db.$disconnect();
  }
}

const [a, b] = await Promise.all([counts(ORIGINAL_URL), counts(RESTORED_URL)]);
let bad = 0;
const rows = [...new Set([...a.keys(), ...b.keys()])].sort().map((table) => {
  const original = a.get(table), restored = b.get(table);
  const ok = original === undefined || (restored !== undefined && restored >= original - allowed);
  if (!ok) bad++;
  return { table, original: original ?? 'missing', restored: restored ?? 'missing', result: ok ? 'ok' : 'CHECK' };
});
console.table(rows);
console.log(bad ? `${bad} table(s) need a look.` : `All ${rows.length} tables match.`);
process.exit(bad ? 1 : 0);
