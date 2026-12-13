/**
 * Compares two Postgres databases after a copy (e.g. Supabase -> Neon):
 * exact row counts for every public table, plus an md5 over all rows of the
 * key tables. Read-only on both sides.
 *
 *   npx tsx --env-file=.env scripts/verify-migration.ts SOURCE_ENV_VAR TARGET_ENV_VAR
 *   e.g. ... verify-migration.ts SUPABASE_DIRECT_URL DIRECT_URL
 */
import { PrismaClient } from '@prisma/client';

const [sourceVar, targetVar] = process.argv.slice(2);
if (!sourceVar || !targetVar || !process.env[sourceVar] || !process.env[targetVar]) {
  console.error('Usage: verify-migration.ts SOURCE_ENV_VAR TARGET_ENV_VAR (both must be set)');
  process.exit(2);
}

// Tables whose full contents are hashed (ordered by primary key).
const CHECKSUM_TABLES = ['Project', 'ContractDocument', 'Contractor', 'Province', 'Region'];

async function snapshot(url: string) {
  const db = new PrismaClient({ datasourceUrl: url });
  try {
    const tables = await db.$queryRawUnsafe<{ t: string }[]>(
      `select tablename as t from pg_tables where schemaname = 'public' and tablename <> '_prisma_migrations' order by 1`
    );
    const counts: Record<string, number> = {};
    for (const { t } of tables) {
      const [{ n }] = await db.$queryRawUnsafe<{ n: bigint }[]>(`select count(*) as n from public."${t}"`);
      counts[t] = Number(n);
    }
    const sums: Record<string, string> = {};
    for (const t of CHECKSUM_TABLES) {
      if (!(t in counts)) continue;
      // Same float text on both servers (Supabase defaults extra_float_digits to 0, which
      // rounds), and byte-order sorting so differing collations don't reorder rows.
      const [{ h }] = await db.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(`set local extra_float_digits = 3`);
        return tx.$queryRawUnsafe<{ h: string }[]>(
          `select md5(coalesce(string_agg(md5(x::text), '' order by x.id collate "C"), '')) as h from public."${t}" x`
        );
      }, { timeout: 120_000 });
      sums[t] = h;
    }
    return { counts, sums };
  } finally {
    await db.$disconnect();
  }
}

async function main() {
  const [src, dst] = await Promise.all([snapshot(process.env[sourceVar]!), snapshot(process.env[targetVar]!)]);
  let ok = true;
  const names = [...new Set([...Object.keys(src.counts), ...Object.keys(dst.counts)])].sort();
  console.log('table'.padEnd(24), 'source'.padStart(9), 'target'.padStart(9));
  for (const t of names) {
    const a = src.counts[t];
    const b = dst.counts[t];
    // Tables that exist only in the target are new (e.g. CitizenReport) and must be empty or newer.
    const match = a === undefined ? true : a === b;
    if (!match) ok = false;
    console.log(t.padEnd(24), String(a ?? '-').padStart(9), String(b ?? '-').padStart(9), match ? '' : '  <-- MISMATCH');
  }
  for (const t of Object.keys(src.sums)) {
    const match = src.sums[t] === dst.sums[t];
    if (!match) ok = false;
    console.log(`checksum ${t}:`, match ? 'match' : 'MISMATCH');
  }
  console.log(ok ? '\nOK: target matches source.' : '\nFAILED: see mismatches above.');
  process.exit(ok ? 0 : 1);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
