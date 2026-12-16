/**
 * Recomputes every project's warning signs (src/lib/ingest/flags.ts). The nightly
 * sync does the same; this runs it on its own. With --apply it also rebuilds the
 * area totals (AreaStats.flagged), since no import may follow to do it. Company
 * totals count only "hasn't started" (ContractorEntity.neverStartedCount) and
 * follow at the next import.
 *
 * Older imports wrote their own flags: for example "past deadline" was set on
 * exactly the cancelled contracts, which made every contractor's late count
 * equal its cancelled count.
 *
 *   npx tsx --env-file=.env scripts/ingest/recompute-flags.ts           # dry run: reads only, prints what would change
 *   npx tsx --env-file=.env scripts/ingest/recompute-flags.ts --apply   # writes
 */
import { PrismaClient } from '@prisma/client';
import { lastImportDate, recomputeFlags } from '../../src/lib/ingest/flags';
import { computeAreaStats, writeAreaStats } from '../../src/lib/ingest/area-stats';

const APPLY = process.argv.includes('--apply');
const prisma = new PrismaClient();

async function main() {
  console.log(APPLY ? 'Recomputing flags (WRITING).' : 'Dry run: nothing is written. Pass --apply to write.');
  // Time-based signs count up to the last import, the date the record describes.
  const asOf = await lastImportDate(prisma);
  console.log(`Record date: ${asOf ? asOf.toISOString().slice(0, 10) : 'no import recorded, using today'}`);
  const flags = await recomputeFlags(prisma, {
    apply: APPLY,
    asOf,
    onProgress: (n) => process.stdout.write(`\r  read ${n.toLocaleString()} projects`),
  });
  console.log('\n\nProjects by warning sign (stored → recomputed):');
  console.table(flags.totals.map((t) => ({ ...t, change: t.recomputed - t.stored })));
  console.log(`${flags.changes.length.toLocaleString()} projects ${APPLY ? 'changed' : 'would change'}.`);

  if (APPLY) {
    const areas = await computeAreaStats(prisma);
    await writeAreaStats(prisma, areas);
    const country = areas.find((a) => a.level === 'COUNTRY');
    console.log(`Area totals rebuilt: ${areas.length.toLocaleString()} areas, ${country?.flagged.toLocaleString()} flagged projects in the country.`);
    console.log('\nDone. Regenerate the map data from this same database next: npm run generate:map');
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
