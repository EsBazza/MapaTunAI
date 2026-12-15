/**
 * Recomputes the stored totals (area report cards, contractor counts) from the
 * projects in the database. The dev project holds only part of production's
 * projects, so after copying it its totals must be rebuilt from what is there.
 *
 *   npx tsx --env-file=.env --tsconfig tsconfig.json scripts/dev-refresh-totals.ts --host=<db host>
 *
 * Refuses production (ep-fancy-cherry): production's totals are kept by the import.
 */
import { PrismaClient } from '@prisma/client';
import { computeAreaStats, writeAreaStats } from '@/lib/ingest/area-stats';
import { rebuildContractorEntities } from '@/lib/ingest/contractor-entities';

const prisma = new PrismaClient();

async function main() {
  const host = new URL(process.env.DATABASE_URL ?? '').hostname;
  const arg = process.argv.find((a) => a.startsWith('--host='))?.slice('--host='.length);
  if (host.startsWith('ep-fancy-cherry')) throw new Error('This is production: its totals come from the import.');
  if (arg !== host) throw new Error(`Pass --host=${host} to confirm the database.`);

  const areas = await computeAreaStats(prisma);
  await writeAreaStats(prisma, areas);
  console.log(`area totals: ${areas.length} rows`);
  const entities = await rebuildContractorEntities(prisma, { apply: true });
  console.log('contractor totals:', JSON.stringify(entities).slice(0, 300));
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
